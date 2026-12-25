const v = name => `var(--${name})`;

module.exports = {
  content: ['./pages/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.ts'],
  future: { hoverOnlyWhenSupported: true },
  theme: {
    extend: {
      colors: {
        page: v('page'),
        card: v('card'),
        well: v('well'),
        ink: v('ink'),
        soft: v('soft'),
        line: v('line'),
        brand: v('brand'),
        'on-brand': v('on-brand'),
        danger: v('danger'),
        // Цвет текущего списка, задаётся классом hue-*
        hue: { DEFAULT: v('hue'), deep: v('hue-deep'), ink: v('hue-ink'), solid: v('hue-solid'), on: v('hue-on') },
      },
      fontFamily: { sans: ['var(--font)', 'system-ui', 'sans-serif'] },
      borderRadius: { card: '28px' },
    },
  },
  plugins: [],
};
