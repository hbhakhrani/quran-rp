import { VerseData } from '../types';

export const BISMILLAH_UTHMANI = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ';
export const BISMILLAH_INDOPAK = 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِیْمِ';

/**
 * Bundled fallback Surahs so the app renders immediately even offline.
 * All 114 Surahs are fetched live from the public Quran.com API v4 and cached locally.
 */
export const FALLBACK_SURAHS: Record<number, VerseData[]> = {
  1: [
    {
      verseKey: '1:1',
      ayahNumber: 1,
      text: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ',
      translation: 'In the Name of Allah—the Most Compassionate, Most Merciful.',
    },
    {
      verseKey: '1:2',
      ayahNumber: 2,
      text: 'ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ',
      translation: 'All praise is for Allah—Lord of all worlds,',
    },
    {
      verseKey: '1:3',
      ayahNumber: 3,
      text: 'ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ',
      translation: 'the Most Compassionate, Most Merciful,',
    },
    {
      verseKey: '1:4',
      ayahNumber: 4,
      text: 'مَـٰلِكِ يَوْمِ ٱلدِّينِ',
      translation: 'Master of the Day of Judgment.',
    },
    {
      verseKey: '1:5',
      ayahNumber: 5,
      text: 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ',
      translation: 'You alone we worship and You alone we ask for help.',
    },
    {
      verseKey: '1:6',
      ayahNumber: 6,
      text: 'ٱهْدِنَا ٱلصِّرَٰطَ ٱلْمُسْتَقِيمَ',
      translation: 'Guide us along the Straight Path,',
    },
    {
      verseKey: '1:7',
      ayahNumber: 7,
      text: 'صِرَٰطَ ٱلَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ ٱلْمَغْضُوبِ عَلَيْهِمْ وَلَا ٱلضَّآلِّينَ',
      translation:
        'the Path of those You have blessed—not those You are displeased with, or those who are astray.',
    },
  ],
  112: [
    {
      verseKey: '112:1',
      ayahNumber: 1,
      text: 'قُلْ هُوَ ٱللَّهُ أَحَدٌ',
      translation: 'Say, O Prophet, "He is Allah—One and Indivisible;',
    },
    {
      verseKey: '112:2',
      ayahNumber: 2,
      text: 'ٱللَّهُ ٱلصَّمَدُ',
      translation: 'Allah—the Sustainer needed by all.',
    },
    {
      verseKey: '112:3',
      ayahNumber: 3,
      text: 'لَمْ يَلِدْ وَلَمْ يُولَدْ',
      translation: 'He has never had offspring, nor was He born.',
    },
    {
      verseKey: '112:4',
      ayahNumber: 4,
      text: 'وَلَمْ يَكُن لَّهُۥ كُفُوًا أَحَدٌۢ',
      translation: 'And there is none comparable to Him."',
    },
  ],
  113: [
    {
      verseKey: '113:1',
      ayahNumber: 1,
      text: 'قُلْ أَعُوذُ بِرَبِّ ٱلْفَلَقِ',
      translation: 'Say, O Prophet, "I seek refuge in the Lord of the daybreak',
    },
    {
      verseKey: '113:2',
      ayahNumber: 2,
      text: 'مِن شَرِّ مَا خَلَقَ',
      translation: 'from the evil of whatever He has created,',
    },
    {
      verseKey: '113:3',
      ayahNumber: 3,
      text: 'وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ',
      translation: 'and from the evil of the night when it grows dark,',
    },
    {
      verseKey: '113:4',
      ayahNumber: 4,
      text: 'وَمِن شَرِّ ٱلنَّفَّـٰثَـٰتِ فِى ٱلْعُقَدِ',
      translation: 'and from the evil of those witches casting spells by blowing onto knots,',
    },
    {
      verseKey: '113:5',
      ayahNumber: 5,
      text: 'وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ',
      translation: 'and from the evil of an envier when they envy."',
    },
  ],
  114: [
    {
      verseKey: '114:1',
      ayahNumber: 1,
      text: 'قُلْ أَعُوذُ بِرَبِّ ٱلنَّاسِ',
      translation: 'Say, O Prophet, "I seek refuge in the Lord of humankind,',
    },
    {
      verseKey: '114:2',
      ayahNumber: 2,
      text: 'مَلِكِ ٱلنَّاسِ',
      translation: 'the Master of humankind,',
    },
    {
      verseKey: '114:3',
      ayahNumber: 3,
      text: 'إِلَـٰهِ ٱلنَّاسِ',
      translation: 'the God of humankind,',
    },
    {
      verseKey: '114:4',
      ayahNumber: 4,
      text: 'مِن شَرِّ ٱلْوَسْوَاسِ ٱلْخَنَّاسِ',
      translation: 'from the evil of the lurking whisperer—',
    },
    {
      verseKey: '114:5',
      ayahNumber: 5,
      text: 'ٱلَّذِى يُوَسْوِسُ فِى صُدُورِ ٱلنَّاسِ',
      translation: 'who whispers into the hearts of humankind—',
    },
    {
      verseKey: '114:6',
      ayahNumber: 6,
      text: 'مِنَ ٱلْجِنَّةِ وَٱلنَّاسِ',
      translation: 'from among jinn and humankind."',
    },
  ],
};
