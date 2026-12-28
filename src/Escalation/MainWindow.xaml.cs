using System;
using System.Diagnostics;
using System.IO;
using System.Text.Json;
using System.Threading.Tasks;
using System.Windows;
using Microsoft.Web.WebView2.Core;

namespace Escalation
{
    public partial class MainWindow : Window
    {
        // The game is served from this made-up host name, mapped to the "web" folder next to the exe.
        // Its localStorage (the save game) lives in %LOCALAPPDATA%\Escalation\WebView2 and survives updates.
        const string Host = "escalation.game";
        static readonly string DataDir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Escalation");
        static readonly string WindowFile = Path.Combine(DataDir, "window.json");

        public MainWindow()
        {
            InitializeComponent();
            View.DefaultBackgroundColor = System.Drawing.Color.FromArgb(0x1F, 0x45, 0xD3);
            LoadBounds();
            Loaded += async (_, _) => await StartAsync();
            Closing += (_, _) => SaveBounds();
        }

        async Task StartAsync()
        {
            try
            {
                Directory.CreateDirectory(DataDir);
                var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(DataDir, "WebView2"));
                await View.EnsureCoreWebView2Async(env);
                var core = View.CoreWebView2;

                var web = Path.Combine(AppContext.BaseDirectory, "web");
                if (!File.Exists(Path.Combine(web, "index.html")))
                    throw new FileNotFoundException("The game files are missing from " + web + ". Reinstall Escalation.");
                core.SetVirtualHostNameToFolderMapping(Host, web, CoreWebView2HostResourceAccessKind.DenyCors);

                core.Settings.AreDevToolsEnabled = false;
                core.Settings.IsStatusBarEnabled = false;
                core.Settings.AreDefaultContextMenusEnabled = false;
                core.Settings.IsPasswordAutosaveEnabled = false;
                core.Settings.IsGeneralAutofillEnabled = false;

                // Links in the game (Steam, SadServers, ...) open in the normal browser.
                core.NewWindowRequested += (_, e) => { e.Handled = true; OpenExternal(e.Uri); };
                core.NavigationStarting += (_, e) =>
                {
                    if (!e.Uri.StartsWith("https://" + Host + "/", StringComparison.OrdinalIgnoreCase))
                    {
                        e.Cancel = true;
                        OpenExternal(e.Uri);
                    }
                };
                core.DocumentTitleChanged += (_, _) => Title = string.IsNullOrWhiteSpace(core.DocumentTitle) ? "Escalation" : core.DocumentTitle;

                core.Navigate("https://" + Host + "/index.html");
            }
            catch (WebView2RuntimeNotFoundException)
            {
                ShowError("This game needs the Microsoft Edge WebView2 Runtime, which is part of Windows 11. " +
                          "Install it from https://developer.microsoft.com/microsoft-edge/webview2/ and start Escalation again.");
            }
            catch (Exception ex)
            {
                ShowError(ex.Message);
            }
        }

        void ShowError(string text)
        {
            ErrorText.Text = text;
            ErrorPanel.Visibility = Visibility.Visible;
        }

        static void OpenExternal(string uri)
        {
            if (uri.StartsWith("https://", StringComparison.OrdinalIgnoreCase) || uri.StartsWith("http://", StringComparison.OrdinalIgnoreCase))
            {
                try { Process.Start(new ProcessStartInfo(uri) { UseShellExecute = true }); } catch { /* no default browser */ }
            }
        }

        record Bounds(double Left, double Top, double Width, double Height, bool Max);

        void LoadBounds()
        {
            try
            {
                if (!File.Exists(WindowFile)) return;
                var b = JsonSerializer.Deserialize<Bounds>(File.ReadAllText(WindowFile));
                if (b == null || b.Width < MinWidth || b.Height < MinHeight) return;
                // only restore when the window would still be on a screen
                if (b.Left < SystemParameters.VirtualScreenLeft - 50 || b.Top < SystemParameters.VirtualScreenTop - 50 ||
                    b.Left + 100 > SystemParameters.VirtualScreenLeft + SystemParameters.VirtualScreenWidth ||
                    b.Top + 100 > SystemParameters.VirtualScreenTop + SystemParameters.VirtualScreenHeight) return;
                WindowStartupLocation = WindowStartupLocation.Manual;
                Left = b.Left; Top = b.Top; Width = b.Width; Height = b.Height;
                if (b.Max) WindowState = WindowState.Maximized;
            }
            catch { /* ignore a broken file */ }
        }

        void SaveBounds()
        {
            try
            {
                var r = WindowState == WindowState.Normal ? new Rect(Left, Top, Width, Height) : RestoreBounds;
                Directory.CreateDirectory(DataDir);
                File.WriteAllText(WindowFile, JsonSerializer.Serialize(new Bounds(r.Left, r.Top, r.Width, r.Height, WindowState == WindowState.Maximized)));
            }
            catch { /* not important */ }
        }
    }
}
