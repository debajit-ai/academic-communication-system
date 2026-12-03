/**
 * Canonical ACS Design System Tokens
 * Dark theme · near-black canvas · single violet accent · 8px spacing scale
 */

export const tokens = {
  theme: 'dark' as const,

  colors: {
    bg: {
      canvas: '#050505',
      subtle: '#08080A',
      elevated: '#0D0D10',
      surface: '#111111',
    },
    glass: {
      surface: 'rgba(17, 17, 20, 0.72)',
      elevated: 'rgba(20, 20, 24, 0.86)',
      hover: 'rgba(28, 28, 34, 0.82)',
      backdropBlur: '16px',
    },
    border: {
      subtle: 'rgba(255, 255, 255, 0.08)',
      muted: '#222226',
      hover: 'rgba(255, 255, 255, 0.16)',
      accent: 'rgba(139, 92, 246, 0.40)',
    },
    text: {
      primary: '#FFFFFF',
      secondary: '#A1A1AA',
      muted: '#71717A',
      accent: '#C4B5FD',
    },
    accent: {
      primary: '#8B5CF6',
      hover: '#7C3AED',
      soft: 'rgba(139, 92, 246, 0.14)',
      glow: 'rgba(139, 92, 246, 0.25)',
    },
    gold: {
      bright: '#FFD54A',
      primary: '#F5B700',
      amber: '#FFB300',
      soft: 'rgba(245, 183, 0, 0.14)',
      glow: 'rgba(255, 213, 74, 0.34)',
    },
    semantic: {
      success: '#10B981',
      warning: '#F5B700',
      danger: '#EF4444',
    },
  },

  radii: {
    sm: '12px',
    md: '14px',
    lg: '16px',
    pill: '9999px',
  },

  /** Strict 8px spacing scale */
  spacing: {
    0: '0px',
    1: '8px',
    2: '16px',
    3: '24px',
    4: '32px',
    5: '40px',
    6: '48px',
    8: '64px',
    10: '80px',
    12: '96px',
  },

  typography: {
    fonts: {
      display: '"Inter Tight", "Space Grotesk", "Inter", -apple-system, BlinkMacSystemFont, sans-serif',
      editorial: '"Instrument Serif", Georgia, serif',
      ui: '"Inter Tight", "Inter", -apple-system, BlinkMacSystemFont, sans-serif',
      mono: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    },
    scale: {
      displayHero: {
        fontSize: '3.5rem',
        lineHeight: '1.05',
        letterSpacing: '-0.03em',
        fontWeight: 600,
      },
      displayMd: {
        fontSize: '2.25rem',
        lineHeight: '1.15',
        letterSpacing: '-0.025em',
        fontWeight: 600,
      },
      h1: {
        fontSize: '1.5rem',
        lineHeight: '1.25',
        letterSpacing: '-0.02em',
        fontWeight: 600,
      },
      h2: {
        fontSize: '1.125rem',
        lineHeight: '1.35',
        letterSpacing: '-0.015em',
        fontWeight: 600,
      },
      h3: {
        fontSize: '1rem',
        lineHeight: '1.4',
        letterSpacing: '-0.01em',
        fontWeight: 600,
      },
      body: {
        fontSize: '0.875rem',
        lineHeight: '1.6',
        fontWeight: 400,
      },
      caption: {
        fontSize: '0.75rem',
        lineHeight: '1.5',
        fontWeight: 500,
      },
      mono: {
        fontSize: '0.75rem',
        lineHeight: '1.4',
        fontWeight: 500,
      },
    },
  },

  motion: {
    ui: {
      durationMs: 200,
      duration: 0.2,
      ease: [0, 0, 0.2, 1] as const,
      css: '200ms cubic-bezier(0, 0, 0.2, 1)',
    },
    page: {
      durationMs: 600,
      duration: 0.6,
      ease: [0.22, 1, 0.36, 1] as const,
      css: '600ms cubic-bezier(0.22, 1, 0.36, 1)',
    },
  },
} as const;

export type DesignTokens = typeof tokens;
