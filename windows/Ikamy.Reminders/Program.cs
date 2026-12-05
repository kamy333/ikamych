using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Runtime.InteropServices;
using System.Runtime.Serialization;
using System.Runtime.Serialization.Json;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;

[assembly: System.Runtime.Versioning.TargetFramework(".NETFramework,Version=v4.8")]

namespace Ikamy.Reminders
{
    internal static class Program
    {
        [STAThread]
        private static void Main(string[] args)
        {
            bool demo = args.Contains("--demo");
            bool background = args.Contains("--background");
            string name = @"Local\iKamyDesktopReminders" + (demo ? "Demo" : "");
            using (var guard = new Mutex(false, name))
            using (var showWindow = new EventWaitHandle(false, EventResetMode.AutoReset, name + "Show"))
            {
                bool acquired;
                try { acquired = guard.WaitOne(0); }
                catch (AbandonedMutexException) { acquired = true; }
                if (!acquired)
                {
                    if (!background) showWindow.Set();
                    return;
                }

                try
                {
                    ServicePointManager.SecurityProtocol = SecurityProtocolType.SystemDefault;
                    Application.EnableVisualStyles();
                    Application.SetCompatibleTextRenderingDefault(false);
                    using (var application = new ReminderApplication(showWindow, demo, background))
                        Application.Run(application);
                }
                finally { guard.ReleaseMutex(); }
            }
        }
    }

    [DataContract]
    internal sealed class Reminder
    {
        [DataMember(Name = "keys")] public string[] Keys { get; set; }
        [DataMember(Name = "mum")] public bool Mum { get; set; }
        [DataMember(Name = "person")] public string Person { get; set; }
        [DataMember(Name = "headline")] public string Headline { get; set; }
        [DataMember(Name = "title")] public string Title { get; set; }
        [DataMember(Name = "when")] public string When { get; set; }
        [DataMember(Name = "detail")] public string Detail { get; set; }
        [DataMember(Name = "url")] public string Url { get; set; }
        [DataMember(Name = "replaces")] public string Replaces { get; set; }
        [DataMember(Name = "calendarOnly")] public bool CalendarOnly { get; set; }

        internal static Reminder Preview(bool mum)
        {
            return new Reminder {
                Mum = mum, Person = mum ? "Pour Maman" : "Pour toi",
                Headline = mum ? "Dans 2 heures" : "Dans 1 heure", Title = "Rendez-vous de test",
                When = "Exemple d’affichage", Keys = new string[0]
            };
        }
    }

    [DataContract]
    internal sealed class ReminderFeed
    {
        [DataMember(Name = "alerts")] public Reminder[] Alerts { get; set; }
    }

    internal sealed class ReminderApplication : ApplicationContext
    {
        private static readonly string DataDirectory = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "iKamy", "Rappels");
        private static readonly Uri Endpoint = new Uri("https://ikamy.ch/public/calendar_desktop_reminders.php");

        private readonly EventWaitHandle showWindow;
        private readonly bool demo;
        private readonly NotifyIcon tray;
        private readonly ControlWindow controls;
        private readonly System.Windows.Forms.Timer timer;
        private readonly HttpClient http;
        private readonly DismissedReminders dismissed;
        private Reminder[] pending;
        private ReminderWindow popup;
        private Reminder visibleReminder;
        private DateTime pollAfter = DateTime.MinValue;
        private bool polling;
        private bool exiting;

        internal ReminderApplication(EventWaitHandle showWindow, bool demo, bool background)
        {
            this.showWindow = showWindow;
            this.demo = demo;
            dismissed = new DismissedReminders(demo ? null : Path.Combine(DataDirectory, "dismissed.txt"));
            http = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false })
            {
                Timeout = TimeSpan.FromSeconds(12)
            };

            controls = new ControlWindow(demo);
            controls.FormClosing += delegate(object sender, FormClosingEventArgs e)
            {
                if (e.CloseReason != CloseReason.UserClosing) return;
                e.Cancel = true;
                controls.ClosePreview();
                controls.Hide();
            };

            var menu = new ContextMenuStrip();
            menu.Items.Add("Ouvrir", null, delegate { ShowControls(); });
            menu.Items.Add("Quitter", null, delegate { ExitThread(); });
            tray = new NotifyIcon
            {
                Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath) ?? SystemIcons.Application,
                Text = "Rappels iKamy",
                ContextMenuStrip = menu,
                Visible = true
            };
            tray.DoubleClick += delegate { ShowControls(); };
            if (!background) controls.Show();

            timer = new System.Windows.Forms.Timer { Interval = 500 };
            timer.Tick += OnTick;
            timer.Start();
        }

        private void ShowControls()
        {
            controls.Show();
            if (controls.WindowState == FormWindowState.Minimized) controls.WindowState = FormWindowState.Normal;
            controls.Activate();
        }

        private async void OnTick(object sender, EventArgs e)
        {
            if (showWindow.WaitOne(0)) ShowControls();
            if (demo || polling || DateTime.UtcNow < pollAfter) return;
            polling = true;
            pollAfter = DateTime.UtcNow.AddSeconds(30);
            string phase = "l’accès Windows";
            try
            {
                string tokenPath = Path.Combine(DataDirectory, "token.dat");
                if (!File.Exists(tokenPath))
                {
                    SetUnavailable("Accès à iKamy.ch à configurer.");
                    return;
                }
                var token = Encoding.UTF8.GetString(ProtectedData.Unprotect(
                    File.ReadAllBytes(tokenPath), null, DataProtectionScope.CurrentUser));
                phase = "la connexion";
                using (var request = new HttpRequestMessage(HttpMethod.Get, Endpoint))
                {
                    request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
                    using (var response = await http.SendAsync(request))
                    {
                        if (response.StatusCode == HttpStatusCode.Unauthorized || response.StatusCode == HttpStatusCode.Forbidden)
                        {
                            SetUnavailable("Accès à iKamy.ch refusé.");
                            return;
                        }
                        if (!response.IsSuccessStatusCode)
                        {
                            SetUnavailable("iKamy.ch indisponible (HTTP " + (int)response.StatusCode + ").");
                            return;
                        }
                        phase = "la lecture des rappels";
                        using (var stream = await response.Content.ReadAsStreamAsync())
                        {
                            var feed = (ReminderFeed)new DataContractJsonSerializer(typeof(ReminderFeed)).ReadObject(stream);
                            pending = (feed.Alerts ?? new Reminder[0]).Where(alert => alert != null && alert.Keys != null
                                && alert.Keys.Length > 0 && alert.Keys.All(key => !string.IsNullOrEmpty(key))).ToArray();
                        }
                    }
                }
                if (exiting) return;
                controls.SetStatus("Connecté à iKamy.ch", true);
                ShowNext();
                UpdateCounts();
            }
            catch (Exception error)
            {
                string reason = error.GetType().Name;
                for (var cause = error; cause != null; cause = cause.InnerException)
                {
                    var webError = cause as WebException;
                    if (webError != null) reason = webError.Status.ToString();
                }
                SetUnavailable("Échec de " + phase + " (" + reason + ").");
            }
            finally { polling = false; }
        }

        private void ShowNext()
        {
            if (exiting || pending == null) return;
            if (popup != null)
            {
                var replacement = pending.FirstOrDefault(alert => alert.Replaces != null
                    && visibleReminder.Keys.Contains(alert.Replaces)
                    && IsUndismissed(alert));
                if (replacement != null)
                {
                    popup.Close();
                    OpenReminder(replacement);
                }
                return;
            }
            var next = pending.FirstOrDefault(IsUndismissed);
            if (next != null) OpenReminder(next);
        }

        private bool IsUndismissed(Reminder reminder)
        {
            return reminder.Keys.Any(key => !dismissed.Contains(key));
        }

        private void SetUnavailable(string message)
        {
            if (exiting) return;
            pending = null;
            controls.SetStatus(message, false);
            UpdateCounts();
        }

        private void UpdateCounts()
        {
            if (pending == null)
            {
                controls.SetReminderCounts(null, null);
                return;
            }

            int yours = visibleReminder != null && !visibleReminder.Mum ? 1 : 0;
            int mum = visibleReminder != null && visibleReminder.Mum ? 1 : 0;
            foreach (var reminder in pending.Where(IsUndismissed))
            {
                if (visibleReminder != null && reminder.Keys.Intersect(visibleReminder.Keys).Any()) continue;
                if (reminder.Mum) mum++;
                else yours++;
            }
            controls.SetReminderCounts(yours, mum);
        }

        private void OpenReminder(Reminder reminder)
        {
            controls.ClosePreview();
            var window = new ReminderWindow(reminder);
            popup = window;
            visibleReminder = reminder;
            window.FormClosed += delegate(object sender, FormClosedEventArgs e)
            {
                popup = null;
                visibleReminder = null;
                if (exiting) return;
                if (e.CloseReason == CloseReason.UserClosing && reminder.Keys.Length > 0)
                    dismissed.Record(reminder.Keys);
                UpdateCounts();
                pollAfter = DateTime.MinValue;
            };
            window.Show();
        }

        protected override void ExitThreadCore()
        {
            exiting = true;
            timer.Stop();
            timer.Dispose();
            tray.Visible = false;
            tray.Dispose();
            http.Dispose();
            if (popup != null) popup.Dispose();
            controls.Dispose();
            base.ExitThreadCore();
        }
    }

    internal sealed class DismissedReminders
    {
        private readonly string path;
        private readonly Dictionary<string, long> items = new Dictionary<string, long>();
        private static readonly long Keep = TimeSpan.FromDays(14).Ticks;

        internal DismissedReminders(string path)
        {
            this.path = path;
            if (path == null || !File.Exists(path)) return;
            try
            {
                long oldest = DateTime.UtcNow.Ticks - Keep;
                foreach (string row in File.ReadLines(path))
                {
                    string[] fields = row.Split('|');
                    long value;
                    if (fields.Length == 2 && long.TryParse(fields[1], out value) && value >= oldest)
                        items[fields[0]] = value;
                }
            }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
        }

        internal bool Contains(string key)
        {
            long seen;
            return items.TryGetValue(key, out seen) && seen >= DateTime.UtcNow.Ticks - Keep;
        }

        internal void Record(IEnumerable<string> keys)
        {
            long now = DateTime.UtcNow.Ticks;
            foreach (string key in keys) items[key] = now;
            if (path == null) return;

            string tempPath = path + ".tmp";
            try
            {
                Directory.CreateDirectory(Path.GetDirectoryName(path));
                foreach (string old in items.Where(item => item.Value < now - Keep).Select(item => item.Key).ToArray())
                    items.Remove(old);
                File.WriteAllLines(tempPath, items.Select(item => item.Key + "|" + item.Value));
                if (File.Exists(path)) File.Replace(tempPath, path, null);
                else File.Move(tempPath, path);
            }
            catch (IOException) { }
            catch (UnauthorizedAccessException) { }
        }
    }

    internal sealed class WindowScale
    {
        [DllImport("user32.dll")]
        private static extern uint GetDpiForSystem();

        private readonly double scale = GetDpiForSystem() / 96.0;

        internal int Pixels(int value) { return (int)Math.Round(value * scale); }
        internal Point Point(int x, int y) { return new Point(Pixels(x), Pixels(y)); }
        internal Size Size(int width, int height) { return new Size(Pixels(width), Pixels(height)); }
    }

    internal sealed class ControlWindow : Form
    {
        private readonly Label status;
        private readonly Label yourCount;
        private readonly Label mumCount;
        private ReminderWindow preview;

        internal ControlWindow(bool demo)
        {
            var layout = new WindowScale();
            Text = "Rappels iKamy";
            AccessibleName = Text;
            Font = new Font("Segoe UI", 10F);
            ForeColor = Color.FromArgb(15, 23, 42);
            BackColor = Color.White;
            AutoScaleMode = AutoScaleMode.None;
            ClientSize = layout.Size(420, 270);
            FormBorderStyle = FormBorderStyle.FixedDialog;
            StartPosition = FormStartPosition.CenterScreen;
            MaximizeBox = false;
            Activated += delegate { TopMost = true; };
            Deactivate += delegate { TopMost = false; };

            var title = new Label { Text = "Rappels iKamy", Font = new Font("Segoe UI", 17F, FontStyle.Bold), AutoSize = true, Location = layout.Point(20, 18) };
            status = new Label
            {
                Name = "ConnectionStatus", Text = demo ? "Mode test" : "Connexion à iKamy.ch…", Location = layout.Point(22, 56),
                Size = layout.Size(375, 26), ForeColor = Color.FromArgb(71, 85, 105), AutoEllipsis = true
            };
            var section = new Label
            {
                Text = "Rappels en cours", Location = layout.Point(22, 92), AutoSize = true,
                ForeColor = Color.FromArgb(71, 85, 105)
            };
            Controls.AddRange(new Control[] { title, status, section });
            yourCount = AddReminderRow(layout, "Pour toi", 123, false);
            mumCount = AddReminderRow(layout, "Pour Maman", 190, true);
            SetReminderCounts(null, null);
        }

        private Label AddReminderRow(WindowScale layout, string person, int top, bool mum)
        {
            var row = new Panel
            {
                Location = layout.Point(20, top), Size = layout.Size(380, 57), BackColor = Color.FromArgb(241, 245, 249)
            };
            var label = new Label
            {
                Text = person, Location = layout.Point(14, 7), AutoSize = true,
                Font = new Font("Segoe UI", 10F, FontStyle.Bold)
            };
            var count = new Label
            {
                Name = mum ? "MumReminderCount" : "YourReminderCount", Location = layout.Point(14, 30),
                AutoSize = true, ForeColor = Color.FromArgb(51, 65, 85)
            };
            var button = new Button
            {
                Name = mum ? "PreviewMum" : "PreviewYours", Text = "Aperçu", AccessibleName = "Aperçu · " + person,
                Location = layout.Point(250, 10), Size = layout.Size(116, 37),
                BackColor = ReminderWindow.RecipientColor(mum), ForeColor = this.ForeColor, FlatStyle = FlatStyle.Flat
            };
            button.FlatAppearance.BorderColor = ReminderWindow.RecipientAccent(mum);
            button.Click += delegate { OpenPreview(mum); };
            row.Controls.AddRange(new Control[] { label, count, button });
            Controls.Add(row);
            return count;
        }

        internal void SetStatus(string message, bool connected)
        {
            status.Text = message;
            status.ForeColor = connected ? Color.FromArgb(15, 118, 110) : Color.FromArgb(71, 85, 105);
        }

        internal void SetReminderCounts(int? yours, int? mum)
        {
            yourCount.Text = FormatCount(yours);
            mumCount.Text = FormatCount(mum);
        }

        private static string FormatCount(int? count)
        {
            if (!count.HasValue) return "—";
            if (count.Value == 0) return "Aucun rappel";
            return count.Value == 1 ? "1 rappel" : count.Value + " rappels";
        }

        private void OpenPreview(bool mum)
        {
            ClosePreview();
            preview = new ReminderWindow(Reminder.Preview(mum), isPreview: true);
            preview.FormClosed += delegate { preview = null; };
            preview.Show(this);
        }

        internal void ClosePreview()
        {
            if (preview != null) preview.Close();
        }
    }

    internal sealed class ReminderWindow : Form
    {
        private readonly bool isPreview;
        protected override bool ShowWithoutActivation { get { return !isPreview; } }

        internal static Color RecipientColor(bool mum)
        {
            return mum ? Color.FromArgb(252, 165, 165) : Color.FromArgb(0, 220, 227);
        }

        internal static Color RecipientAccent(bool mum)
        {
            return mum ? Color.FromArgb(185, 28, 28) : Color.FromArgb(8, 145, 178);
        }

        internal ReminderWindow(Reminder reminder, bool isPreview = false)
        {
            this.isPreview = isPreview;
            var layout = new WindowScale();
            Color ink = Color.FromArgb(15, 23, 42);
            Color tint = RecipientColor(reminder.Mum);
            Color accent = RecipientAccent(reminder.Mum);
            Uri appointmentUrl;
            bool canOpen = Uri.TryCreate(reminder.Url, UriKind.Absolute, out appointmentUrl)
                && appointmentUrl.Scheme == Uri.UriSchemeHttps && appointmentUrl.IsDefaultPort
                && appointmentUrl.Host == "ikamy.ch" && appointmentUrl.UserInfo.Length == 0
                && appointmentUrl.AbsolutePath == "/public/calendar.php";
            bool hasDetail = !string.IsNullOrEmpty(reminder.Detail);
            int contentHeight = hasDetail ? 220 : 193;
            Text = isPreview ? "Aperçu de rappel iKamy" : "Rappel iKamy";
            AccessibleName = Text;
            Font = new Font("Segoe UI", 10F);
            ForeColor = ink;
            BackColor = Color.White;
            AutoScaleMode = AutoScaleMode.None;
            ClientSize = layout.Size(460, contentHeight + (canOpen ? 48 : 0));
            FormBorderStyle = FormBorderStyle.None;
            StartPosition = FormStartPosition.Manual;
            ShowInTaskbar = false;
            TopMost = true;
            KeyPreview = true;
            KeyDown += delegate(object sender, KeyEventArgs args) { if (args.KeyCode == Keys.Escape) Close(); };

            var header = new Panel { BackColor = tint, Dock = DockStyle.Top, Height = layout.Pixels(48) };
            header.Controls.Add(new Panel { BackColor = accent, Dock = DockStyle.Left, Width = layout.Pixels(6) });
            header.Controls.Add(new Label
            {
                Text = reminder.Person, Location = layout.Point(20, 12), Size = layout.Size(370, 25),
                Font = new Font("Segoe UI", 12F, FontStyle.Bold), ForeColor = ink
            });
            var close = new Button
            {
                Name = "DismissReminder", AccessibleName = "Fermer le rappel", Text = "×", Location = layout.Point(407, 4),
                Size = layout.Size(46, 40), FlatStyle = FlatStyle.Flat, BackColor = tint, ForeColor = ink,
                Font = new Font("Segoe UI", 18F, FontStyle.Bold)
            };
            close.FlatAppearance.BorderSize = 0;
            close.FlatAppearance.MouseOverBackColor = Color.White;
            close.Click += delegate { Close(); };
            header.Controls.Add(close);
            Controls.Add(header);

            Controls.Add(new Label
            {
                Text = reminder.Headline, Location = layout.Point(20, 60), Size = layout.Size(420, 47),
                Font = new Font("Segoe UI", 22F, FontStyle.Bold), AutoEllipsis = true
            });
            Controls.Add(new Label
            {
                Text = reminder.Title, Location = layout.Point(21, 109), Size = layout.Size(417, 44),
                Font = new Font("Segoe UI", 13F, FontStyle.Bold), AutoEllipsis = true
            });
            var timing = reminder.When + (hasDetail ? Environment.NewLine + reminder.Detail : "");
            Controls.Add(new Label
            {
                Text = timing, Location = layout.Point(22, 156), Size = layout.Size(415, hasDetail ? 50 : 30),
                ForeColor = Color.FromArgb(51, 65, 85), AutoEllipsis = true
            });
            if (canOpen)
            {
                var open = new Button
                {
                    Name = "OpenAppointment", Text = reminder.CalendarOnly ? "Ouvrir le calendrier" : "Ouvrir le rendez-vous",
                    Location = layout.Point(22, contentHeight), Size = layout.Size(206, 36),
                    FlatStyle = FlatStyle.Flat, BackColor = ink, ForeColor = Color.White, Cursor = Cursors.Hand
                };
                open.FlatAppearance.BorderSize = 0;
                open.Click += delegate { OpenAppointment(appointmentUrl); };
                Controls.Add(open);
            }
            var area = Screen.PrimaryScreen.WorkingArea;
            Location = new Point(area.Left + (area.Width - Width) / 2, area.Top + (area.Height - Height) / 2);
        }

        private void OpenAppointment(Uri url)
        {
            try
            {
                using (Process.Start(new ProcessStartInfo(url.AbsoluteUri) { UseShellExecute = true })) { }
            }
            catch (Win32Exception)
            {
                MessageBox.Show(this, "Impossible d’ouvrir le navigateur par défaut.", Text,
                    MessageBoxButtons.OK, MessageBoxIcon.Warning);
                return;
            }
            Close();
        }

        protected override void OnShown(EventArgs e)
        {
            base.OnShown(e);
            var area = Screen.PrimaryScreen.WorkingArea;
            Location = new Point(area.Left + (area.Width - Width) / 2, area.Top + (area.Height - Height) / 2);
        }
    }
}
