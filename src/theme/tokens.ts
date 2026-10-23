// Generated file.
export const tokens = {
  "light": {
    "bg": "#F6F4F1",
    "surface": "#FFFFFF",
    "surface2": "#EDEAE5",
    "overlaySheet": "#FFFFFF",
    "border": "#E4E0DA",
    "borderInput": "#8A847C",
    "text": "#1C1A17",
    "textMuted": "#5F5951",
    "accent": "#1F5FD1",
    "accentStrong": "#174AA6",
    "accentSoft": "#E5EEFC",
    "onAccent": "#FFFFFF",
    "focus": "#1F5FD1",
    "danger": "#B42318",
    "success": "#1D7542",
    "warning": "#985500",
    "qStrength": "#C0352B",
    "qFlexibility": "#1E6CBF",
    "qBalance": "#2A7A30",
    "qCardio": "#8B3DAD",
    "ringTrack": "#8F877E"
  },
  "dark": {
    "bg": "#121110",
    "surface": "#1C1A18",
    "surface2": "#272421",
    "overlaySheet": "#232120",
    "border": "#35312D",
    "borderInput": "#7F786F",
    "text": "#F3F0EC",
    "textMuted": "#ADA69D",
    "accent": "#6FA8FF",
    "accentStrong": "#A9CBFF",
    "accentSoft": "#1C2B47",
    "onAccent": "#0B1628",
    "focus": "#6FA8FF",
    "danger": "#FF7B70",
    "success": "#5CC98A",
    "warning": "#F0B04A",
    "qStrength": "#FF7D70",
    "qFlexibility": "#6FB0FF",
    "qBalance": "#6FCF74",
    "qCardio": "#D190F0",
    "ringTrack": "#7A736B"
  },
  "accents": {
    "blue": {
      "light": {
        "accent": "#1F5FD1",
        "accentStrong": "#174AA6",
        "accentSoft": "#E5EEFC",
        "onAccent": "#FFFFFF",
        "focus": "#1F5FD1"
      },
      "dark": {
        "accent": "#6FA8FF",
        "accentStrong": "#A9CBFF",
        "accentSoft": "#1C2B47",
        "onAccent": "#0B1628",
        "focus": "#6FA8FF"
      }
    },
    "indigo": {
      "light": {
        "accent": "#3A4BC4",
        "accentStrong": "#2C3A9E",
        "accentSoft": "#E7EAFB",
        "onAccent": "#FFFFFF",
        "focus": "#3A4BC4"
      },
      "dark": {
        "accent": "#8E9BFF",
        "accentStrong": "#B4BCFF",
        "accentSoft": "#262B4D",
        "onAccent": "#0F1222",
        "focus": "#8E9BFF"
      }
    },
    "orange": {
      "light": {
        "accent": "#B84A0E",
        "accentStrong": "#93390A",
        "accentSoft": "#FCEBDD",
        "onAccent": "#FFFFFF",
        "focus": "#B84A0E"
      },
      "dark": {
        "accent": "#FF9A5C",
        "accentStrong": "#FFC29B",
        "accentSoft": "#40261A",
        "onAccent": "#241005",
        "focus": "#FF9A5C"
      }
    },
    "green": {
      "light": {
        "accent": "#1E7A45",
        "accentStrong": "#165E35",
        "accentSoft": "#E2F3E8",
        "onAccent": "#FFFFFF",
        "focus": "#1E7A45"
      },
      "dark": {
        "accent": "#5FD08F",
        "accentStrong": "#9BE5B9",
        "accentSoft": "#183424",
        "onAccent": "#06190E",
        "focus": "#5FD08F"
      }
    },
    "purple": {
      "light": {
        "accent": "#7A3DB8",
        "accentStrong": "#5F2D91",
        "accentSoft": "#F1E7FB",
        "onAccent": "#FFFFFF",
        "focus": "#7A3DB8"
      },
      "dark": {
        "accent": "#C996FF",
        "accentStrong": "#DEBEFF",
        "accentSoft": "#33234A",
        "onAccent": "#1A0B2B",
        "focus": "#C996FF"
      }
    },
    "red": {
      "light": {
        "accent": "#C02C3A",
        "accentStrong": "#9A2230",
        "accentSoft": "#FBE6E8",
        "onAccent": "#FFFFFF",
        "focus": "#C02C3A"
      },
      "dark": {
        "accent": "#FF7F8B",
        "accentStrong": "#FFB3BA",
        "accentSoft": "#45202A",
        "onAccent": "#2A0A10",
        "focus": "#FF7F8B"
      }
    }
  },
  "accentDefault": "blue",
  "space": [
    0,
    4,
    8,
    12,
    16,
    20,
    24,
    32,
    48,
    64
  ],
  "radius": {
    "sm": 8,
    "md": 12,
    "lg": 16,
    "xl": 24,
    "pill": 999
  },
  "type": {
    "xs": {
      "size": 12,
      "line": 16,
      "weight": "500"
    },
    "sm": {
      "size": 14,
      "line": 20,
      "weight": "400"
    },
    "base": {
      "size": 16,
      "line": 24,
      "weight": "400"
    },
    "lg": {
      "size": 20,
      "line": 28,
      "weight": "600"
    },
    "xl": {
      "size": 24,
      "line": 30,
      "weight": "700"
    },
    "2xl": {
      "size": 32,
      "line": 38,
      "weight": "700"
    },
    "timer": {
      "size": 64,
      "line": 68,
      "weight": "700"
    }
  },
  "layout": {
    "gutter": 16,
    "tabbar_height": 64,
    "header_height": 56,
    "touch_min": 48,
    "max_content_width": 560,
    "row_height": 64,
    "thumb": 48
  },
  "motion": {
    "fast": 120,
    "base": 220,
    "slow": 360
  }
} as const;

export type ColorRole = keyof typeof tokens.light;
export type AccentName = keyof typeof tokens.accents;
export type TypeRole = keyof typeof tokens.type;
