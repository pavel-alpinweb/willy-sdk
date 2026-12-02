import { useEffect } from 'react'
import { definePreview } from '@storybook/react-vite'
import addonA11y from '@storybook/addon-a11y'
import addonDocs from '@storybook/addon-docs'
import i18next, { SUPPORTED_LANGUAGES, DEFAULT_LANGUAGE } from '@/localization/i18n'
import '@/index.scss'

export default definePreview({
    addons: [addonA11y(), addonDocs()],
    globalTypes: {
        locale: {
            name: 'Locale',
            description: 'Internationalization locale',
            defaultValue: DEFAULT_LANGUAGE,
            toolbar: {
                icon: 'globe',
                items: SUPPORTED_LANGUAGES.map((lang) => ({
                    value: lang,
                    title: lang.toUpperCase(),
                })),
                showName: true,
            },
        },
    },
    decorators: [
        (Story, context) => {
            const selectedLocale = context.globals.locale || DEFAULT_LANGUAGE;

            useEffect(() => {
                if (i18next.language !== selectedLocale) {
                    void i18next.changeLanguage(selectedLocale);
                }
            }, [selectedLocale]);

            return <Story />;
        },
    ],
    parameters: {
        viewport: {
            defaultViewport: 'mobile1',
        },
        controls: {
            matchers: {
                color: /(background|color)$/i,
                date: /Date$/i,
            },
        },
    },
});
