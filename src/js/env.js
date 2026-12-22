var env = {
    "app": {
        "version": "0.1.0",
        "framerate": 10
    },
    "canvas": {
        "width": 648,
        "height": 320
    },
    "table" : {
        "format": "cartesian",
        "units": "mm",
        "x": {
            "min": 0.0,
            "max": 520.0
        },
        "y": {
            "min": 0.0,
            "max": 225.0
        }
    },
    "motor": {
        "speed": 2000.0
    },
    "ball": {
        "diameter": 8.0
    },
    "gcode": {
        "command": "G1"
    },
    "recalculate_pattern": false,
    "mouse": {
        "pressed": false,
        "x": null,
        "y": null
    }
};

// When the app is hosted by the OctoPrint plugin, the Sand Table tab passes the
// plugin's settings in the URL (table_x, table_y, ball, speed). They replace the
// defaults above before anything reads them. Not used by the CLI (no window).
if (typeof window !== 'undefined' && window.location) {
    const query = new URLSearchParams(window.location.search);
    const positive = (name) => {
        const value = parseFloat(query.get(name));
        return value > 0 ? value : null;
    };
    env.table.x.max = positive("table_x") ?? env.table.x.max;
    env.table.y.max = positive("table_y") ?? env.table.y.max;
    env.ball.diameter = positive("ball") ?? env.ball.diameter;
    env.motor.speed = positive("speed") ?? env.motor.speed;
}

// The canvas draws one pixel per mm, with a margin around the table
env.canvas.width = env.table.x.max - env.table.x.min + 128;
env.canvas.height = env.table.y.max - env.table.y.min + 95;

export default env;