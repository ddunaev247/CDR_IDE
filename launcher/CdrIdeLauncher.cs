using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;

[assembly: AssemblyTitle("CDR SMS Inspector & Studio")]
[assembly: AssemblyDescription("Local RAM-Only CDR Log Inspector for MSGW & PROTEI SMSFW")]
[assembly: AssemblyProduct("CDR_IDE")]
[assembly: AssemblyCompany("CDR_IDE")]
[assembly: AssemblyCopyright("MIT License")]
[assembly: AssemblyVersion("1.2.0.0")]
[assembly: AssemblyFileVersion("1.2.0.0")]

namespace CdrIdeLauncher
{
    internal static class Program
    {
        private const int DefaultPort = 8765;
        private const int MaxBodyBytes = 4 * 1024 * 1024;
        private static readonly string BaseDir = AppDomain.CurrentDomain.BaseDirectory;
        private static readonly string ConfigDir = Path.Combine(BaseDir, "config");
        private static readonly string UserConfigPath = Path.Combine(ConfigDir, "user_schema.json");
        private static readonly Assembly CurrentAsm = Assembly.GetExecutingAssembly();
        private static volatile bool _running = true;

        private static readonly Dictionary<string, RouteEntry> StaticRoutes = new Dictionary<string, RouteEntry>(StringComparer.OrdinalIgnoreCase)
        {
            { "/", new RouteEntry("index.html", "cdr_index.html", "text/html; charset=utf-8") },
            { "/index.html", new RouteEntry("index.html", "cdr_index.html", "text/html; charset=utf-8") },
            { "/static/style.css", new RouteEntry(Path.Combine("static", "style.css"), "cdr_style.css", "text/css; charset=utf-8") },
            { "/static/app.js", new RouteEntry(Path.Combine("static", "app.js"), "cdr_app.js", "application/javascript; charset=utf-8") },
            { "/config/default_schema.json", new RouteEntry(Path.Combine("config", "default_schema.json"), "cdr_default_schema.json", "application/json; charset=utf-8") }
        };

        private sealed class RouteEntry
        {
            public string DiskRelativePath { get; private set; }
            public string ResourceName { get; private set; }
            public string ContentType { get; private set; }

            public RouteEntry(string diskRelativePath, string resourceName, string contentType)
            {
                DiskRelativePath = diskRelativePath;
                ResourceName = resourceName;
                ContentType = contentType;
            }
        }

        private static int Main(string[] args)
        {
            try
            {
                Console.OutputEncoding = Encoding.UTF8;
                Console.Title = "CDR SMS Inspector & Studio (Localhost)";
            }
            catch
            {
                // Ignore if running without an attached console handle
            }

            bool openBrowser = true;
            foreach (string arg in args)
            {
                if (string.Equals(arg, "--no-browser", StringComparison.OrdinalIgnoreCase))
                {
                    openBrowser = false;
                }
            }

            TcpListener listener = StartLoopbackListener(DefaultPort);
            if (listener == null)
            {
                Console.Error.WriteLine("Не удалось запустить локальный HTTP-сервер на 127.0.0.1.");
                return 1;
            }

            int boundPort = ((IPEndPoint)listener.LocalEndpoint).Port;
            string appUrl = "http://127.0.0.1:" + boundPort;

            Console.CancelKeyPress += (sender, e) =>
            {
                e.Cancel = true;
                _running = false;
                try { listener.Stop(); } catch { }
            };

            Console.WriteLine("==================================================");
            Console.WriteLine("  CDR SMS Inspector & Studio (Native Standalone)");
            Console.WriteLine("  Режим безопасности: 127.0.0.1 Loopback / RAM-Only");
            Console.WriteLine("  Адрес: " + appUrl);
            Console.WriteLine("  Закройте это окно или нажмите Ctrl+C для выхода.");
            Console.WriteLine("==================================================");

            if (openBrowser)
            {
                ThreadPool.QueueUserWorkItem(_ => LaunchBrowserWindow(appUrl));
            }

            while (_running)
            {
                try
                {
                    TcpClient client = listener.AcceptTcpClient();
                    ThreadPool.QueueUserWorkItem(_ => HandleClient(client));
                }
                catch (SocketException)
                {
                    if (!_running) break;
                }
                catch (ObjectDisposedException)
                {
                    break;
                }
            }

            return 0;
        }

        private static TcpListener StartLoopbackListener(int preferredPort)
        {
            for (int port = preferredPort; port < preferredPort + 20; port++)
            {
                TcpListener candidate = null;
                try
                {
                    candidate = new TcpListener(IPAddress.Loopback, port);
                    candidate.Start();
                    return candidate;
                }
                catch
                {
                    if (candidate != null)
                    {
                        try { candidate.Stop(); } catch { }
                    }
                }
            }

            try
            {
                TcpListener fallback = new TcpListener(IPAddress.Loopback, 0);
                fallback.Start();
                return fallback;
            }
            catch
            {
                return null;
            }
        }

        private static void HandleClient(TcpClient client)
        {
            using (client)
            {
                client.ReceiveTimeout = 10000;
                client.SendTimeout = 10000;

                try
                {
                    NetworkStream stream = client.GetStream();
                    string method;
                    string path;
                    byte[] body;
                    if (!ReadHttpRequest(stream, out method, out path, out body))
                    {
                        return;
                    }

                    int qIdx = path.IndexOf('?');
                    if (qIdx >= 0) path = path.Substring(0, qIdx);

                    RouteEntry staticRoute;
                    if ((method == "GET" || method == "HEAD") && StaticRoutes.TryGetValue(path, out staticRoute))
                    {
                        byte[] payload = LoadAssetBytes(staticRoute);
                        if (payload == null)
                        {
                            WriteResponse(stream, 404, "Not Found", "text/plain; charset=utf-8", Encoding.UTF8.GetBytes("Asset not found"), method == "HEAD");
                            return;
                        }
                        WriteResponse(stream, 200, "OK", staticRoute.ContentType, payload, method == "HEAD");
                        return;
                    }

                    if (method == "GET" && string.Equals(path, "/api/config", StringComparison.OrdinalIgnoreCase))
                    {
                        byte[] schemaBytes = LoadActiveSchemaBytes();
                        WriteResponse(stream, 200, "OK", "application/json; charset=utf-8", schemaBytes, false);
                        return;
                    }

                    if (method == "POST" && string.Equals(path, "/api/config", StringComparison.OrdinalIgnoreCase))
                    {
                        HandleSaveConfig(stream, body);
                        return;
                    }

                    if (method == "POST" && string.Equals(path, "/api/config/reset", StringComparison.OrdinalIgnoreCase))
                    {
                        if (File.Exists(UserConfigPath))
                        {
                            File.Delete(UserConfigPath);
                        }
                        byte[] schemaBytes = LoadActiveSchemaBytes();
                        WriteResponse(stream, 200, "OK", "application/json; charset=utf-8", schemaBytes, false);
                        return;
                    }

                    WriteResponse(stream, 404, "Not Found", "text/plain; charset=utf-8", Encoding.UTF8.GetBytes("Not Found"), method == "HEAD");
                }
                catch
                {
                    // Ignore malformed or aborted browser connections
                }
            }
        }

        private static bool ReadHttpRequest(NetworkStream stream, out string method, out string path, out byte[] body)
        {
            method = null;
            path = null;
            body = new byte[0];

            MemoryStream headerBuf = new MemoryStream();
            byte[] singleByte = new byte[1];
            int matchState = 0;

            while (headerBuf.Length < 65536)
            {
                int read = stream.Read(singleByte, 0, 1);
                if (read <= 0) return false;
                byte b = singleByte[0];
                headerBuf.WriteByte(b);

                if ((matchState == 0 || matchState == 2) && b == '\r') matchState++;
                else if (matchState == 1 && b == '\n') matchState = 2;
                else if (matchState == 3 && b == '\n') break;
                else matchState = (b == '\r') ? 1 : 0;
            }

            string headerText = Encoding.ASCII.GetString(headerBuf.ToArray());
            string[] lines = headerText.Split(new[] { "\r\n" }, StringSplitOptions.RemoveEmptyEntries);
            if (lines.Length == 0) return false;

            string[] requestLine = lines[0].Split(' ');
            if (requestLine.Length < 2) return false;

            method = requestLine[0].Trim().ToUpperInvariant();
            path = requestLine[1].Trim();

            int contentLength = 0;
            for (int i = 1; i < lines.Length; i++)
            {
                int colon = lines[i].IndexOf(':');
                if (colon <= 0) continue;
                string name = lines[i].Substring(0, colon).Trim();
                if (string.Equals(name, "Content-Length", StringComparison.OrdinalIgnoreCase))
                {
                    int.TryParse(lines[i].Substring(colon + 1).Trim(), out contentLength);
                }
            }

            if (contentLength > MaxBodyBytes) return false;
            if (contentLength > 0)
            {
                body = new byte[contentLength];
                int offset = 0;
                while (offset < contentLength)
                {
                    int n = stream.Read(body, offset, contentLength - offset);
                    if (n <= 0) return false;
                    offset += n;
                }
            }

            return true;
        }

        private static byte[] LoadAssetBytes(RouteEntry entry)
        {
            string diskPath = Path.Combine(BaseDir, entry.DiskRelativePath);
            if (File.Exists(diskPath))
            {
                return File.ReadAllBytes(diskPath);
            }

            using (Stream res = CurrentAsm.GetManifestResourceStream(entry.ResourceName))
            {
                if (res == null) return null;
                byte[] buf = new byte[res.Length];
                int offset = 0;
                while (offset < buf.Length)
                {
                    int n = res.Read(buf, offset, buf.Length - offset);
                    if (n <= 0) break;
                    offset += n;
                }
                return buf;
            }
        }

        private static byte[] LoadActiveSchemaBytes()
        {
            if (File.Exists(UserConfigPath))
            {
                return File.ReadAllBytes(UserConfigPath);
            }
            RouteEntry defEntry = StaticRoutes["/config/default_schema.json"];
            byte[] data = LoadAssetBytes(defEntry);
            return data ?? Encoding.UTF8.GetBytes("{\"delimiter\":\"|\",\"profiles\":{},\"smpp_errors\":{},\"gsm_map_errors\":{}}");
        }

        private static void HandleSaveConfig(NetworkStream stream, byte[] body)
        {
            try
            {
                string json = Encoding.UTF8.GetString(body);
                JavaScriptSerializer serializer = new JavaScriptSerializer { MaxJsonLength = MaxBodyBytes };
                Dictionary<string, object> parsed = serializer.Deserialize<Dictionary<string, object>>(json);
                if (parsed == null || !parsed.ContainsKey("schema_data"))
                {
                    WriteResponse(stream, 400, "Bad Request", "application/json; charset=utf-8",
                        Encoding.UTF8.GetBytes("{\"status\":\"error\",\"message\":\"Missing schema_data\"}"), false);
                    return;
                }

                string serializedSchema = serializer.Serialize(parsed["schema_data"]);
                if (!Directory.Exists(ConfigDir))
                {
                    Directory.CreateDirectory(ConfigDir);
                }
                File.WriteAllText(UserConfigPath, serializedSchema, Encoding.UTF8);
                WriteResponse(stream, 200, "OK", "application/json; charset=utf-8",
                    Encoding.UTF8.GetBytes("{\"status\":\"ok\",\"message\":\"Schema saved\"}"), false);
            }
            catch
            {
                WriteResponse(stream, 500, "Internal Server Error", "application/json; charset=utf-8",
                    Encoding.UTF8.GetBytes("{\"status\":\"error\"}"), false);
            }
        }

        private static void WriteResponse(NetworkStream stream, int statusCode, string reason, string contentType, byte[] payload, bool headOnly)
        {
            StringBuilder sb = new StringBuilder();
            sb.AppendFormat("HTTP/1.1 {0} {1}\r\n", statusCode, reason);
            sb.AppendFormat("Content-Type: {0}\r\n", contentType);
            sb.AppendFormat("Content-Length: {0}\r\n", payload.Length);
            sb.Append("Cache-Control: no-store, no-cache, must-revalidate, max-age=0\r\n");
            sb.Append("Pragma: no-cache\r\n");
            sb.Append("X-Content-Type-Options: nosniff\r\n");
            sb.Append("Referrer-Policy: no-referrer\r\n");
            sb.Append("Connection: close\r\n\r\n");

            byte[] headerBytes = Encoding.ASCII.GetBytes(sb.ToString());
            stream.Write(headerBytes, 0, headerBytes.Length);
            if (!headOnly && payload.Length > 0)
            {
                stream.Write(payload, 0, payload.Length);
            }
            stream.Flush();
        }

        private static void LaunchBrowserWindow(string url)
        {
            Thread.Sleep(250);

            string[] edgeCandidates = new[]
            {
                Environment.ExpandEnvironmentVariables(@"%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"),
                Environment.ExpandEnvironmentVariables(@"%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"),
                Environment.ExpandEnvironmentVariables(@"%LocalAppData%\Microsoft\Edge\Application\msedge.exe")
            };

            foreach (string exe in edgeCandidates)
            {
                if (File.Exists(exe))
                {
                    try
                    {
                        Process.Start(exe, "--app=" + url + " --window-size=1480,920");
                        return;
                    }
                    catch
                    {
                        // Try next browser candidate
                    }
                }
            }

            try
            {
                Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
            }
            catch
            {
                Console.WriteLine("Откройте вручную в браузере: " + url);
            }
        }
    }
}
