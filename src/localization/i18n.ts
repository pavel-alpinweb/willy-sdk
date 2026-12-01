import i18next, { type Resource } from 'i18next'
import { initReactI18next } from 'react-i18next'
import localizationData from '../configs/localization.json'

export const SUPPORTED_LANGUAGES = ['en', 'ru'] as const
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number]

export const DEFAULT_LANGUAGE: SupportedLanguage = 'en'
export const DEFAULT_NAMESPACE = 'translation' as const

type RawDictionary = typeof localizationData
type TranslationKey = keyof RawDictionary

function buildResources(dictionary: RawDictionary): Resource {
    // Явно объявляем структуру языка: неймспейс -> словарь строк
    const resources: Record<SupportedLanguage, Record<typeof DEFAULT_NAMESPACE, Record<string, string>>> = {
        en: { [DEFAULT_NAMESPACE]: {} },
        ru: { [DEFAULT_NAMESPACE]: {} },
    }

    for (const lang of SUPPORTED_LANGUAGES) {
        resources[lang] = {
            [DEFAULT_NAMESPACE]: {},
        }
    }

    for (const [key, langMap] of Object.entries(dictionary)) {
        for (const lang of SUPPORTED_LANGUAGES) {
            const translation = (langMap as Record<string, string>)[lang]
            if (translation !== undefined) {
                resources[lang][DEFAULT_NAMESPACE][key] = translation
            }
        }
    }

    return resources
}

const resources = buildResources(localizationData)

void i18next.use(initReactI18next).init({
    resources,
    lng: DEFAULT_LANGUAGE,
    fallbackLng: DEFAULT_LANGUAGE,
    supportedLngs: SUPPORTED_LANGUAGES,
    defaultNS: DEFAULT_NAMESPACE,
    interpolation: {
        escapeValue: false,
    },
    debug: false,
})

export default i18next

declare module 'i18next' {
    interface CustomTypeOptions {
        defaultNS: typeof DEFAULT_NAMESPACE
        resources: {
            translation: Record<TranslationKey, string>
        }
    }
}
