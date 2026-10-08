const { hairlineWidth } = require('nativewind/theme');
const plugin = require('tailwindcss/plugin');

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{ts,tsx}', './src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: { DEFAULT: 'hsl(var(--primary))', foreground: 'hsl(var(--primary-foreground))' },
        secondary: { DEFAULT: 'hsl(var(--secondary))', foreground: 'hsl(var(--secondary-foreground))' },
        destructive: { DEFAULT: 'hsl(var(--destructive))' },
        muted: { DEFAULT: 'hsl(var(--muted))', foreground: 'hsl(var(--muted-foreground))' },
        accent: { DEFAULT: 'hsl(var(--accent))', foreground: 'hsl(var(--accent-foreground))' },
        popover: { DEFAULT: 'hsl(var(--popover))', foreground: 'hsl(var(--popover-foreground))' },
        card: { DEFAULT: 'hsl(var(--card))', foreground: 'hsl(var(--card-foreground))' },
        // Heart Flint brand tokens
        // Ember & Plum (mockups/heart-flint-redesign.html, section 07)
        plum: { 50: '#F5F0FF', 100: '#EBE1FF', 300: '#B69CFF', 500: '#7C4DFF', 600: '#6A35F0', 700: '#5524C9', 900: '#26124F' },
        ember: { 400: '#FF7A59', 500: '#FF5A5F', rose: '#F43F73', orange: '#FF8A3D' },
        ink: '#1B1530',
        canvas: '#FBF8F6',
        surface: { DEFAULT: 'hsl(var(--card))', 2: 'hsl(var(--muted))' },
        like: '#10B981',
        pass: '#F43F5E',
        superlike: '#3B82F6',
        boost: '#A855F7',
        gold: '#F5B83D',
        // Legacy aliases kept so existing screens pick up the new palette.
        brand: '#6A35F0',
        'super-like': '#3B82F6',
        gray: '#7A718B',
        dark: '#1B1530',
        white: '#FFFFFF',
        black: '#000000',
      },
      borderRadius: { xl: '32px', lg: '16px', md: '14px', sm: '10px', card: '24px' },
      fontFamily: {
        sans: ['PlusJakartaSans_400Regular'],
        display: ['Fraunces_700Bold'],
        'display-semibold': ['Fraunces_600SemiBold'],
        // The real italic face: iOS slanting the upright one lost stacked Vietnamese marks ("rồi" drawn as "rôi").
        'display-italic': ['Fraunces_700Bold_Italic'],
      },
      borderWidth: { hairline: hairlineWidth() },
    },
  },
  plugins: [
    require('tailwindcss-animate'),
    // React Native picks a font weight by family name, so each weight utility selects its Plus Jakarta Sans face.
    plugin(({ addUtilities }) => {
      addUtilities({
        '.font-normal': { fontFamily: 'PlusJakartaSans_400Regular' },
        '.font-medium': { fontFamily: 'PlusJakartaSans_500Medium' },
        '.font-semibold': { fontFamily: 'PlusJakartaSans_600SemiBold' },
        '.font-bold': { fontFamily: 'PlusJakartaSans_700Bold' },
        '.font-extrabold': { fontFamily: 'PlusJakartaSans_800ExtraBold' },
      });
    }),
  ],
};
