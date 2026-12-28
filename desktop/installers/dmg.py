import os

app = defines["app"]
files = [app]
symlinks = {"Applications": "/Applications"}
icon = os.path.join(app, "Contents", "Resources", "AppIcon.icns")
background = defines["background"]
format = "UDZO"
window_rect = ((180, 160), (920, 312))
icon_size = 128
text_size = 14
icon_locations = {"DS Audio.app": (245, 136), "Applications": (675, 136)}
show_toolbar = show_sidebar = show_status_bar = show_pathbar = show_tab_view = False
