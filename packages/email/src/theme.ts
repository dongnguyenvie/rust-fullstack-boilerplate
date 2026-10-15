/**
 * Email design tokens: the Heart Flint "Ember & Plum" palette from
 * `apps/web/assets/css/main.css`, reduced to what mail needs. Plum is the
 * accent and the button fill (white on plum-600 passes AA; the rose → orange
 * brand gradient does not render reliably in mail clients).
 *
 * Values are literal hex rather than CSS variables on purpose: mail clients
 * strip `<style>` blocks and have no `var()` support worth relying on, so every
 * colour has to arrive inline.
 */
export const theme = {
  color: {
    paper: '#fbf8f6',
    paperAlt: '#f6f1ee',
    card: '#ffffff',

    ink: '#1b1530',
    inkSoft: '#4b4360',
    inkFaint: '#7a718b',

    line: '#ece4df',
    lineStrong: '#ddd2cb',

    brand: '#6a35f0',
    brandDeep: '#5524c9',
    brandSoft: '#f5f0ff',

    gain: '#15803d',
    gainSoft: '#e6f4ea',
    warn: '#a16207',
    warnSoft: '#fdf3dc',
    loss: '#c81e4b',
    lossSoft: '#fde7ec',
  },

  font: {
    /** The web app's Plus Jakarta Sans when the client has it, else the system UI face. */
    body: "'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    /** Figures line up in tables only with a tabular/mono face. */
    mono: "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace",
  },

  size: {
    container: 560,
    radius: 16,
  },
} as const;

export type Theme = typeof theme;
