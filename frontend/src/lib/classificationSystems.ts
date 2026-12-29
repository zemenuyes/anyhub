import {
  ShoppingBag,
  Wrench,
  Home,
  Briefcase,
  Zap,
  Stethoscope,
  FileText,
  type LucideIcon,
} from 'lucide-react';

export type ClassificationSystemCode =
  | 'SYS_PROD'
  | 'SYS_SRV'
  | 'SYS_PRM'
  | 'SYS_EMP'
  | 'SYS_GIG'
  | 'SYS_MED'
  | 'SYS_OPP';

export interface ClassificationSystem {
  code: ClassificationSystemCode;
  /** Lucide icon component rendered alongside the system name. */
  icon: LucideIcon;
  names: { en: string; am: string; om: string; ti: string };
}

export const CLASSIFICATION_SYSTEMS: ClassificationSystem[] = [
  {
    code: 'SYS_PROD',
    icon: ShoppingBag,
    names: {
      en: 'Products & Merchandise',
      am: 'ምርቶች እና ሸቀጦች',
      om: 'Oomishaalee fi Meeshaalee',
      ti: 'ፍርያትን ኣቑሑን',
    },
  },
  {
    code: 'SYS_SRV',
    icon: Wrench,
    names: {
      en: 'Professional & Local Services',
      am: 'ሙያዊ እና አካባቢያዊ አገልግሎቶች',
      om: 'Tajaajiloota Ogummaa fi Naannoo',
      ti: 'ሞያውን ከባብያውን ኣገልግሎታት',
    },
  },
  {
    code: 'SYS_PRM',
    icon: Home,
    names: {
      en: 'Property & Real Estate',
      am: 'ንብረት እና ሪል እስቴት',
      om: 'Qabeenyaa fi Mana Jireenyaa',
      ti: 'ንብረትን ሪል እስቴትን',
    },
  },
  {
    code: 'SYS_EMP',
    icon: Briefcase,
    names: {
      en: 'Jobs & Workforce',
      am: 'ሥራዎች እና የሥራ ዕድሎች',
      om: 'Hojiiwwanii fi Carraa Hojii',
      ti: 'ስራሕትን ዕድላት ስራሕን',
    },
  },
  {
    code: 'SYS_GIG',
    icon: Zap,
    names: {
      en: 'Freelance & Digital Gigs',
      am: 'ፍሪላንስ እና ዲጂታል ሥራዎች',
      om: 'Tajaajila Bilisaa (Freelance)',
      ti: 'ፍሪላንስን ዲጂታል ስራሕትን',
    },
  },
  {
    code: 'SYS_MED',
    icon: Stethoscope,
    names: {
      en: 'Healthcare & Medical',
      am: 'ጤና እና ሕክምና',
      om: 'Fayyaa fi Yaala',
      ti: 'ጥዕናን ሕክምናን',
    },
  },
  {
    code: 'SYS_OPP',
    icon: FileText,
    names: {
      en: 'Tenders & Business Opportunities',
      am: 'ጨረታዎች እና የንግድ ዕድሎች',
      om: 'Caalbaasii fi Carraawwan Daldalaa',
      ti: 'ጨረታታትን ናይ ንግዲ ዕድላትን',
    },
  },
];

export function getClassificationSystemName(code: string, language: string): string {
  const system = CLASSIFICATION_SYSTEMS.find(item => item.code === code);
  if (!system) return code;
  const lang = language === 'or' ? 'om' : language;
  return system.names[lang as keyof typeof system.names] || system.names.en;
}
