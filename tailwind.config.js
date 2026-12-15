/** @type {import('tailwindcss').Config} */
module.exports = {
    darkMode: 'class',
    content: [
        './app/**/*.{js,jsx,ts,tsx}',
        './components/**/*.{js,jsx,ts,tsx}',
        './src/**/*.{js,jsx,ts,tsx}',
    ],
    presets: [require('nativewind/preset')],
    theme: {
        extend: {
            colors: { mint: '#FFFFFF', night: '#0F0F0F', signal: '#F5F5F5', ink: '#1A1A1A', mist: '#F5F5F5', 'signal-soft': '#1A1A1A' },
            fontFamily: { sans: ['Inter'], serif: ['Merriweather'], display: ['Merriweather'], body: ['Inter'], 'body-semibold': ['Inter'] },
        },
    },
    plugins: [],
};
