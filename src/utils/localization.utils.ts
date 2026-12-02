import i18n, {
    DEFAULT_LANGUAGE,
    SUPPORTED_LANGUAGES,
    type SupportedLanguage,
} from '@/localization/i18n'

export type { SupportedLanguage }

export type LocalizedContent = Partial<Record<SupportedLanguage, string>> | string | null | undefined

function isSupportedLanguage(lang: string | undefined): lang is SupportedLanguage {
    return typeof lang === 'string' && (SUPPORTED_LANGUAGES as readonly string[]).includes(lang)
}

export function getCurrentLanguage(): SupportedLanguage {
    const resolved = i18n.resolvedLanguage ?? i18n.language
    if (isSupportedLanguage(resolved)) {
        return resolved
    }
    return DEFAULT_LANGUAGE
}

export async function changeLanguage(language: SupportedLanguage): Promise<void> {
    await i18n.changeLanguage(language)
}

export function tContent(value: LocalizedContent, fallback = ''): string {
    if (value === null || value === undefined) {
        return fallback
    }

    if (typeof value === 'string') {
        return value
    }

    const currentLang = getCurrentLanguage()
    const currentTranslation = value[currentLang]
    if (currentTranslation && currentTranslation.trim() !== '') {
        return currentTranslation
    }

    const defaultTranslation = value[DEFAULT_LANGUAGE]
    if (defaultTranslation && defaultTranslation.trim() !== '') {
        return defaultTranslation
    }

    for (const lang of SUPPORTED_LANGUAGES) {
        const translation = value[lang]
        if (translation && translation.trim() !== '') {
            return translation
        }
    }

    return fallback
}
