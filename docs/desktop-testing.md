# Testing on other desktops

WebAppStars is developed and tested on GNOME with Wayland. This page explains what to check on other desktops, so that anyone can test and report back. Reports are what turns "expected to work" into "tested" in the table of the README.

## What should work everywhere, and what may differ

Everything that follows a freedesktop standard should work on any desktop: menu entries and icons, notifications, downloads, spell checking, client certificates, backup and restore, permissions and block lists.

What depends on the desktop:

| Feature | How it works | Desktops that should support it |
|---|---|---|
| Window grouped under the right icon on the taskbar | The window class (X11) or app id (Wayland) matches the menu entry. Checked under XFCE's window manager in X11: the class is `webappstars-<id>`, the same as `StartupWMClass` | all |
| Unread count on the icon | The Unity launcher entry signal, sent with `gdbus` | Ubuntu Dock, Dash to Dock, KDE Plasma. Not expected on XFCE, Cinnamon, MATE |
| Shortcut on the desktop opens without a warning | Each desktop keeps its "trusted launcher" mark in its own way (see below) | all, to be confirmed |
| Remembered window position | Only possible on X11. On Wayland the compositor decides | X11 sessions |
| Screen sharing | System portal on Wayland (needs PipeWire and the portal of the desktop), a small chooser on X11 | to be confirmed |
| Tray icon | Not implemented | none |

Trusted launchers on the desktop: GNOME, Cinnamon, MATE, Budgie and COSMIC get `metadata::trusted`, XFCE gets the checksum mark `metadata::xfce-exe-checksum` (plus trusted), KDE Plasma and LXQt only need the executable bit, which is always set.

## Setting up a test machine

You do not need to install anything on your computer: use a live image in a virtual machine (GNOME Boxes, virt-manager or VirtualBox). Suggested images:

- KDE Plasma: Fedora KDE spin or Kubuntu (test the Wayland and the X11 session; pick it on the login screen);
- XFCE: Xubuntu;
- Cinnamon: Linux Mint Cinnamon;
- COSMIC: Pop!_OS with COSMIC or the Fedora COSMIC spin.

Give the machine 4 GB of memory and enable 3D acceleration if the program offers it. If the window stays blank in a virtual machine, start the AppImage with `--disable-gpu`.

Install WebAppStars from the releases page (AppImage, `.deb` or `.rpm`) inside the machine.

## Checklist

Run these steps and note the result of each (works, works with a problem, does not work):

1. Start WebAppStars. Does the window open, and does it look right (text, theme, buttons)?
2. Settings, About, "Copy diagnostics". Keep this text for the report.
3. Add a web app with an address you can sign in to. Is the icon detected, and does the window open with that icon?
4. Look for the web app in the application menu of the desktop. Does it have the right name and icon?
5. With the web app open, does its window group under its own icon on the taskbar or dock (and not under a generic one)?
6. Create the web app with "shortcut on the desktop" ticked. Does the shortcut appear, and does it open without a warning?
7. Trigger a notification from the site. Does the desktop show it, and does clicking it bring the window forward?
8. With the window minimised and a message pending, does the icon show an unread count? (Only expected on some desktops.)
9. Download a file, with the setting "ask where to save" and then "save automatically".
10. Import a client certificate in Settings, if you have one, and check that it is listed.
11. In a web app with screen sharing allowed, start a share in a site that supports it (for example a video call). Does a chooser appear, and does the share work?
12. Close the window and open it again. Is the size remembered? (The position only on X11.)

## Reporting

Open an issue with the template "Compatibility report", paste the diagnostics from step 2 and the list of results. A step that does not work, with what you saw instead, helps most. If a step works, say so too: it is how the table gets filled in.
