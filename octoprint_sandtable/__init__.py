# coding=utf-8
from __future__ import absolute_import

import octoprint.plugin


class SandTablePlugin(
    octoprint.plugin.AssetPlugin,
    octoprint.plugin.SettingsPlugin,
    octoprint.plugin.TemplatePlugin,
):
    """Serves the Sand Table Pattern Maker web app in its own OctoPrint tab."""

    def get_settings_defaults(self):
        # Describes the table the app draws for. Passed to the app in the tab's URL.
        return dict(
            table_x=520.0,
            table_y=225.0,
            ball_diameter=8.0,
            motor_speed=2000.0,
        )

    def get_template_vars(self):
        # Available in the templates as plugin_sandtable_<name>
        return dict(
            table_x=self._settings.get_float(["table_x"]),
            table_y=self._settings.get_float(["table_y"]),
            ball_diameter=self._settings.get_float(["ball_diameter"]),
            motor_speed=self._settings.get_float(["motor_speed"]),
        )

    def get_template_configs(self):
        return [
            dict(
                type="tab",
                name="Sand Table",
                template="sandtable_tab.jinja2",
                custom_bindings=False,
            ),
            dict(
                type="settings",
                name="Sand Table",
                template="sandtable_settings.jinja2",
                custom_bindings=False,
            ),
        ]

    def get_assets(self):
        # The built app lives in static/app (see `npm run build:octoprint`).
        # sandtable_files.js adds the "Preview on sand table" button to the Files list.
        return dict(js=["js/sandtable_files.js"])

    def get_update_information(self):
        return dict()


__plugin_name__ = "Sand Table Pattern Maker"
__plugin_pythoncompat__ = ">=3.7,<4"
__plugin_implementation__ = SandTablePlugin()
