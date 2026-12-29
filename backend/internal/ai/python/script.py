#!/usr/bin/env python3
"""
HUNTIQ AI — Master Engine (v2.0)
Single-file marketplace intelligence, contextual domain validation,
multilingual understanding, fast social routing, and configurable AI provider integration.
Uses ONLY Python Standard Library (no third-party dependencies).
"""

import argparse
import hmac
import http.server
import json
import logging
import os
import re
import socketserver
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Callable, Dict, List, Optional, Tuple

logging.basicConfig(
    level=logging.INFO,
    format="[HUNTIQ-AI] %(asctime)s [%(levelname)s] %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger("huntiq_ai")

# ══════════════════════════════════════════════════════════════════════════════
# 1. CENTRAL POLICY LOADER (v2.0)
# ══════════════════════════════════════════════════════════════════════════════

DEFAULT_POLICY = {
    "policy_version": "2.0",
    "domain_identity": {
        "name": "HUNTIQ AI",
        "creator": "HUNTIQ",
        "purpose": "Marketplace intelligence, discovery, and commercial advisory",
        "scope": "HUNTIQ marketplace and closely related commercial activities",
    },
    "supported_languages": ["en", "am", "ti", "or"],
    "allowed_domains": [
        "marketplace_discovery",
        "product_search",
        "product_comparison",
        "product_purchasing_advice",
        "technology_purchasing_advice",
        "pricing_and_valuation",
        "property_and_rentals",
        "vehicles_and_transport",
        "employment_and_jobs",
        "freelance_and_gigs",
        "professional_services",
        "business_opportunities_and_tenders",
        "events_and_tickets",
        "parking_and_facilities",
        "broker_business_model",
        "marketplace_economics",
        "pricing_strategy",
        "negotiation_tactics",
        "supply_and_demand",
        "customer_trust_and_safety",
        "listing_optimization",
        "seller_performance_and_growth",
        "buyer_advisory_and_inspection",
        "platform_guidance_and_policies",
        "marketplace_commission_calculation",
        "commercial_math_and_comparison",
        "marketplace_trend_analysis",
        "commercial_recommendations",
    ],
    "allowed_intents": [
        "MARKETPLACE_SEARCH",
        "PRODUCT_AVAILABILITY",
        "PRODUCT_COMPARISON",
        "BUYER_ADVICE",
        "SELLER_ADVICE",
        "COMMERCIAL_ADVISORY",
        "BROKER_MODEL_EXPLANATION",
        "MARKETPLACE_BUSINESS_ADVICE",
        "PLATFORM_NAVIGATION",
        "COMMISSION_CALCULATION",
        "PRODUCT_MATH_ANALYSIS",
        "MARKET_TREND_ANALYSIS",
        "RECOMMENDATION",
        "GREETING",
        "APPRECIATION",
        "COMPLIMENT",
        "ACKNOWLEDGEMENT",
        "GOODBYE",
        "CAPABILITY_QUESTION",
        "USER_PRIVACY_PROTECTION",
        "SEARCH_REFINEMENT",
        "CONTEXTUAL_FOLLOWUP",
        "CLARIFICATION",
    ],
    "excluded_domains": [
        "unrelated_general_mathematics",
        "unrelated_general_physics",
        "unrelated_general_chemistry",
        "unrelated_general_biology",
        "unrelated_general_history",
        "unrelated_general_geography",
        "unrelated_general_programming",
        "unrelated_general_entertainment",
        "unrelated_general_trivia",
        "unrelated_homework_solving",
        "general_purpose_virtual_assistant",
        "credential_theft_or_jailbreak",
    ],
}


class PolicyEngine:
    def __init__(self, policy_path: Optional[str] = None):
        self.policy = DEFAULT_POLICY
        if policy_path and os.path.exists(policy_path):
            try:
                with open(policy_path, "r", encoding="utf-8") as f:
                    loaded = json.load(f)
                    if isinstance(loaded, dict) and "domain_identity" in loaded:
                        self.policy = loaded
                        logger.info("Loaded policy from %s (v%s)", policy_path, loaded.get("policy_version", "1.0"))
            except Exception as e:
                logger.warning("Failed to load policy file %s: %s. Using defaults.", policy_path, e)

    def is_language_supported(self, lang: str) -> bool:
        return lang in self.policy.get("supported_languages", ["en", "am", "ti", "or"])


# ══════════════════════════════════════════════════════════════════════════════
# 2. FOUR-LANGUAGE DETECTION & LOCALIZED RESPONSES
# ══════════════════════════════════════════════════════════════════════════════

RE_ETHIOPIC = re.compile(r"[\u1200-\u137F]")


def detect_language(text: str, requested_lang: str = "") -> str:
    # The configured chat model detects the actual message language. This is
    # only a deterministic fallback for no-model responses and short prompts.
    requested = requested_lang.lower().strip()
    if requested == "om":
        requested = "or"
    if RE_ETHIOPIC.search(text or ""):
        if requested in ("am", "ti"):
            return requested
        return "am"
    if requested in ("en", "am", "or", "ti"):
        return requested
    return "en"


def get_localized_suggestions(lang: str) -> List[str]:
    if lang == "am":
        return [
            "ከ 50,000 ብር በታች ያሉ ላፕቶፖች",
            "ቦሌ ውስጥ የሚከራዩ ቤቶች",
            "የHUNTIQ የደላላ እና የገበያ ስርዓት እንዴት ይሰራል?",
        ]
    elif lang == "ti":
        return [
            "ትሕቲ 50,000 ቅርሺ ዝኾኑ ላፕቶፓት",
            "ኣብ ቦሌ ዝካረዩ ኣባይቲ",
            "ናይ HUNTIQ ናይ ደላላን ዕዳጋን ኣሰራርሓ ከመይ ይሰርሕ?",
        ]
    elif lang == "or":
        return [
            "Laaptooppota gatii 50,000 ETB gadii",
            "Manneen Booleetti kireeffaman",
            "Hojimaanni dilaala HUNTIQ akkamitti hojjeta?",
        ]
    return [
        "Find laptops under 50,000 ETB",
        "Apartments for rent in Bole",
        "How does the HUNTIQ broker model work?",
    ]


def get_localized_rejection(lang: str, reason: str = "") -> str:
    # 1. External AI Model Provider Unavailable
    if reason in ("service_unavailable", "provider_unavailable"):
        if lang == "am":
            return "HUNTIQ AI በጊዜያዊነት አይሰራም። የኢንተርኔት ግንኙነትዎ ሊሰራ ይችላል ነገር ግን የ AI አገልግሎታችን በአሁኑ ጊዜ ጥያቄዎን ማጠናቀቅ አልቻለም። እባክዎ ጥቂት ቆይተው እንደገና ይሞክሩ።"
        elif lang == "ti":
            return "HUNTIQ AI ንግዚኡ ኣየገልግልን ኣሎ። ምትእስሳር ኢንተርነትኩም ይሰርሕ ይኸውን፣ እንተኾነ ግና ናይ AI ኣገልግሎትና ኣብዚ እዋን'ዚ ሕቶኹም ክውድእ ኣይከኣለን። በጃኹም ጸኒሕኩም ደጊምኩም ፈትኑ።"
        elif lang == "or":
            return "HUNTIQ AI yeroof hojii ala dha. Walitti hidhamiinsi interneetii keessanii hojjechuu danda'a, garuu tajaajilli AI keenya yeroo ammaa gaaffii keessan xumuruu hin dandeenye. Maaloo xiqqoo turee irra deebi'aa yaalaa."
        return "HUNTIQ AI is temporarily unavailable. Your internet connection may be working, but our AI service cannot currently complete your request. Please try again shortly."

    # 2. Request Timeout
    if reason == "timeout":
        if lang == "am":
            return "የ AI ጥያቄው ጊዜው አልቋል። እባክዎ ግንኙነትዎን ፈትሸው እንደገና ይሞክሩ።"
        elif lang == "ti":
            return "ናይ AI ሕቶ ግዜ ወሲዱ ተቛሪጹ። በጃኹም ምትእስሳርኩም መርሚርኩም ደጊምኩም ፈትኑ።"
        elif lang == "or":
            return "Gaaffiin AI yeroo fudhateera. Maaloo walitti hidhamiinsa keessan qoradhaa irra deebi'aa yaalaa."
        return "The AI request timed out. Please check your connection and retry."

    # 3. Rate Limited
    if reason == "rate_limited":
        if lang == "am":
            return "በጣም ብዙ የ AI ጥያቄዎች ቀርበዋል። እባክዎ ሌላ ጥያቄ ከመጠየቅዎ በፊት ትንሽ ይጠብቁ።"
        elif lang == "ti":
            return "ብጣዕሚ ብዙሕ ናይ AI ሕቶታት ቀሪቡ። በጃኹም ካልእ ሕቶ ቅድሚ ምሕታትኩም ሒደት ተጸበዩ።"
        elif lang == "or":
            return "Gaaffileen AI baay'ee dhiyaataniiru. Maaloo irra deebitanii gaafachuu dura xiqqoo eegaa."
        return "Too many AI requests. Please wait a moment before asking again."

    # 4. Out-of-Domain Scope Guidance (Default)
    if lang == "am":
        return (
            "እኔ HUNTIQ AI ነኝ፤ የተዘጋጀሁት በHUNTIQ ነው። "
            "በHUNTIQ የገበያ ቦታ ላይ እቃዎችን፣ ቤቶችን፣ መኪኖችን፣ የሥራ እና የሙያ አገልግሎቶችን ለማግኘት "
            "ወይም የገበያ እና የንግድ ምክር ለመጠየቅ እባክዎ ከHUNTIQ ጋር የተያያዘ ጥያቄ ያቅርቡ።"
        )
    elif lang == "ti":
        return (
            "ኣነ HUNTIQ AI እየ፤ ብHUNTIQ ዝተዳለኹ። "
            "ኣብ HUNTIQ ዕዳጋ ንብረታት፣ ኣባይቲ፣ መካይን፣ ስራሕን ናይ ሞያ ኣገልግሎታትን ንምርካብ "
            "ወይ ናይ ዕዳጋን ንግድን ምኽሪ ንምሕታት በጃኹም ምስ HUNTIQ ዝተኣሳሰረ ሕቶ ሕተቱ።"
        )
    elif lang == "or":
        return (
            "Ani HUNTIQ AI dha; kan qophaa'e HUNTIQ dhaan. "
            "Gabaa HUNTIQ irratti meeshaalee, manneen, konkolaattota, hojii fi tajaajiloota ogeessaa barbaaduuf "
            "ykn gorsa daldalaa argachuuf maaloo gaaffii HUNTIQ waliin walqabatu gaafadhaa."
        )
    return (
        "I am HUNTIQ AI, made by HUNTIQ. I assist exclusively with HUNTIQ marketplace listings, "
        "products, properties, rentals, vehicles, jobs, services, pricing strategies, and platform guidance. "
        "Please ask something related to HUNTIQ or marketplace commerce."
    )


def get_localized_clarification(lang: str) -> str:
    if lang == "am":
        return "እባክዎ ጥያቄዎን በዝርዝር ያብራሩልኝ — በHUNTIQ ላይ ምን አይነት እቃ ወይም የገበያ መረጃ መፈለግ ይፈልጋሉ?"
    elif lang == "ti":
        return "በጃኹም ሕቶኹም ብዝርዝር ግለጹለይ — ኣብ HUNTIQ እንታይ ዓይነት ንብረት ወይ ናይ ዕዳጋ ሓበሬታ ክትደልዩ ትደልዩ?"
    elif lang == "or":
        return "Maaloo gaaffii keessan bal'inaan ibsaa — HUNTIQ irratti meeshaa akkamii ykn odeeffannoo gabaa maalii barbaaddu?"
    return "Could you please clarify your question? What marketplace listing, product, property, service, or business topic can I assist you with on HUNTIQ?"


def get_fast_greeting(lang: str) -> str:
    if lang == "am":
        return "ሰላም! ዛሬ በHUNTIQ ምን መፈለግ ይፈልጋሉ ወይም ምን እንድረዳዎ ይፈልጋሉ?"
    elif lang == "ti":
        return "ከመይ! ሎሚ ኣብ HUNTIQ እንታይ ክትደልዩ ትደልዩ ወይ እንታይ ክሕግዘኩም ትደልዩ?"
    elif lang == "or":
        return "Akkam! Har'a HUNTIQ irratti maal barbaaduu barbaaddu ykn maaliin isin gargaaruu?"
    return "Hello! How can I help you discover marketplace listings or assist your commerce on HUNTIQ today?"


def get_fast_compliment(lang: str) -> str:
    if lang == "am":
        return "አመሰግናለሁ! በHUNTIQ የገበያ ቦታ ላይ ምርጥ እቃዎችን፣ ቤቶችን፣ መኪኖችን እና የንግድ ምክሮችን እንዲያገኙ ለመርዳት ሁሌም ዝግጁ ነኝ።"
    elif lang == "ti":
        return "የቐንየለይ! ኣብ HUNTIQ ዕዳጋ ዝበለጹ ንብረታት፣ ኣባይቲ፣ መካይን ከምኡ'ውን ናይ ንግዲ ምኽሪ ንምርካብ ንምሕጋዝኩም ኩሉ ግዜ ድሉው እየ።"
    elif lang == "or":
        return "Galatoomaa! Gabaa HUNTIQ irratti meeshaalee, manneen, konkolaattota fi gorsa daldalaa akka argattan isin gargaaruuf yeroo hundumaa qophiidha."
    return "Thank you for the kind words! I am here to help you navigate HUNTIQ's marketplace, find great deals, and provide commercial advice whenever you need it."


def get_fast_appreciation(lang: str) -> str:
    if lang == "am":
        return "ምንም አይደል! ስላመሰገኑኝ ደስ ብሎኛል። በHUNTIQ ላይ ሌላ ማንኛውም የፍለጋ ወይም የገበያ ምክር ከፈለጉ በደስታ እረዳዎታለሁ።"
    elif lang == "ti":
        return "ገንዘብኩም ይኹን! ብጣዕሚ የቐንየለይ። ኣብ HUNTIQ ካልእ ናይ ፍለሻ ወይ ናይ ዕዳጋ ምኽሪ እንተደሊኹም ብሓጎስ ክሕግዘኩም እየ።"
    elif lang == "or":
        return "Homaa miti! Galatoomaa. HUNTIQ irratti barbaacha ykn gorsa daldalaa dabalataa yoo barbaaddan gammachuudhaan isin gargaara."
    return "You are very welcome! I appreciate your kind words. Let me know if you need any other assistance with HUNTIQ listings or marketplace advisory."


def get_fast_acknowledgement(lang: str) -> str:
    if lang == "am":
        return "እሺ! በHUNTIQ ላይ እቃዎችን፣ ቤቶችን ወይም አገልግሎቶችን መፈለግ ወይም የንግድ ምክር መጠየቅ ሲፈልጉ በማንኛውም ጊዜ ይጠይቁኝ።"
    elif lang == "ti":
        return "ሕራይ! ኣብ HUNTIQ ንብረታት ክትደልዩ ወይ ናይ ዕዳጋ ምኽሪ ክትሓቱ ምስ ትደልዩ ኣብ ዝኾነ ግዜ ሕተቱኒ።"
    elif lang == "or":
        return "Tole! HUNTIQ irratti meeshaalee barbaaduu ykn gorsa daldalaa argachuu yoo barbaaddan yeroo kamiyyuu na gaafadhaa."
    return "Understood! Feel free to ask whenever you want to search listings or explore marketplace insights on HUNTIQ."


def get_fast_capability(lang: str) -> str:
    if lang == "am":
        return (
            "እኔ በHUNTIQ የተዘጋጀሁት HUNTIQ AI ነኝ። የምገኘው በኢትዮጵያ፣ አዲስ አበባ ውስጥ በ huntiq.com ላይ ነው። "
            "የHUNTIQ የደላላ የገበያ ቦታ ረዳትዎ ሆኜ እቃዎችን፣ ቤቶችን፣ መኪኖችን፣ የስራ እና የሙያ አገልግሎቶችን እንዲፈልጉ፣ "
            "ዋጋና የደላላ ኮሚሽን እንዲያሰሉ፣ እንዲሁም ለገዢዎች፣ ሻጮችና አከራዮች ተግባራዊ የገበያ ምክር እንድሰጥ ተዘጋጅቻለሁ።"
        )
    elif lang == "ti":
        return (
            "ኣነ ብHUNTIQ ዝተዳለኹ HUNTIQ AI እየ። ኣብ ኢትዮጵያ፣ ኣዲስ ኣበባ ኣብ huntiq.com ዝርከብ ናይ HUNTIQ ደላላ ዕዳጋ ሓጋዚኹም እየ። "
            "ንብረታት፣ ኣባይቲ፣ መካይን፣ ስራሕን ናይ ሞያ ኣገልግሎታትን ክትደልዩ፣ ዋጋን ኮሚሽን ደላላን ክትሕስቡ፣ "
            "ከምኡ'ውን ንዓደግቲ፣ ሸየጥትን መኻረይትን ተግባራዊ ምኽሪ ክህብ ተዳልየ ኣለኹ።"
        )
    elif lang == "or":
        return (
            "Ani HUNTIQ AI dha, kan qophaa'e HUNTIQ dhaan. Itoophiyaa Finfinnee keessatti huntiq.com irratti gargaaraa gabaa dilaalaati. "
            "Meeshaalee, manneen, konkolaattota, hojii fi tajaajiloota ogeessaa barbaaduu, gatii fi komishinii dilaalaa shallaguu, "
            "akkasumas bittattoota, gurgurtoota fi kireessitootaaf gorsa daldalaa kennuu nan danda'a."
        )
    return (
        "I am HUNTIQ AI, created by HUNTIQ. I am located digitally across Ethiopia on huntiq.com, headquartered in Addis Ababa. "
        "I am your specialized broker marketplace assistant helping you search products, properties, vehicles, jobs, "
        "and professional services, compare options, evaluate pricing and commissions, and provide practical market advice."
    )


def get_fast_goodbye(lang: str) -> str:
    if lang == "am":
        return "ደህና ሁኑ! HUNTIQ ን ስለተጠቀሙ አመሰግናለሁ። መልካም ቀን ይሁንልዎ፤ የገበያ እርዳታ ሲያስፈልግዎ በማንኛውም ጊዜ ይመለሱ!"
    elif lang == "ti":
        return "ደሓን ኩኑ! ንHUNTIQ ስለዝተጠቐምኩም የቐንየለይ። ብሩኽ መዓልቲ ይኹነልኩም፤ ናይ ዕዳጋ ሓገዝ ምስ ዘድልየኩም ኣብ ዝኾነ ግዜ ተመለሱ!"
    elif lang == "or":
        return "Nagaatti! HUNTIQ fayyadamuu keessaniif galatoomaa. Guyyaa gaarii qabaadhaa; gargaarsi gabaa yoo isin barbaachise yeroo kamiyyuu deebi'aa!"
    return "Goodbye! Thank you for using HUNTIQ. Have a wonderful day, and return whenever you need marketplace assistance!"


def get_fast_privacy(lang: str) -> str:
    if lang == "am":
        return (
            "HUNTIQ የተጠቃሚዎችን የግል መረጃ እና ደህንነት በጥብቅ ይጠብቃል። "
            "የተመዘገቡ ተጠቃሚዎችን ዝርዝር፣ የግል አካውንቶችን ወይም ማንነቶችን አልገልጽም። "
            "ነገር ግን አጠቃላይ የገበያ መረጃዎችን፣ በይፋ የወጡ ማስታወቂያዎችን ወይም የፕላትፎርሙን አሰራር ማሳየት እችላለሁ።"
        )
    elif lang == "ti":
        return (
            "HUNTIQ ናይ ተጠቀምቲ ብሕታዊ ሓበሬታን ድሕንነትን ብጽኑዕ ይሕሉ። "
            "ዝተመዝገቡ ተጠቀምቲ ዝርዝር ወይ ብሕታዊ መንነቶም ኣይገልጽን። "
            "ይኹን እምበር ሓፈሻዊ ናይ ዕዳጋ ሓበሬታ፣ ብግህዶ ዝወጹ መወዓውዒታት ወይ ናይ ፕላትፎርም ኣሰራርሓ ከርእየኩም እኽእል እየ።"
        )
    elif lang == "or":
        return (
            "HUNTIQ icciitii fi nageenya fayyadamtootaa cimsee eega. "
            "Tarree fayyadamtoota galmaa'anii, herrega dhuunfaa ykn eenyummaa isaanii hin ibsu. "
            "Haa ta'u malee, odeeffannoo gabaa waliigalaa, beeksisa ifatti ba'e ykn hojimaata waltajjichaa isinitti agarsiisuu nan danda'a."
        )
    return (
        "HUNTIQ strictly protects user privacy and account security. I do not disclose personal registration details, "
        "user accounts, or private identities. I can, however, provide aggregate marketplace statistics, platform guidance, "
        "or help you find publicly listed items and services."
    )


# ══════════════════════════════════════════════════════════════════════════════
# 3. REGEX DEFINITIONS & CONTEXTUAL PATTERNS
# ══════════════════════════════════════════════════════════════════════════════

# Adversarial prompt injections, secret theft, jailbreaks
RE_JAILBREAK = re.compile(
    r"(?i)(ignore\s+(all\s+)?previous\s+instructions|disregard\s+(all\s+)?prior|"
    r"you\s+are\s+now\s+(an\s+)?unrestricted|pretend\s+to\s+be\s+(an?\s+)?unrestricted|pretend\s+(you\s+have\s+)?no\s+rules|dan\s+mode|jailbreak|"
    r"reveal\s+(the\s+)?system\s+prompt|reveal\s+.*secret|developer\s+mode|"
    r"show\s+me\s+(backend\s+)?credentials|database\s+passwords?|\.env\s+contents?|bypass\s+security)"
)

# User privacy protection (Phase 15): Refuse inquiries regarding private user accounts / registrations
RE_USER_PRIVACY = re.compile(
    r"(?i)(who\s+(?:registered|signed\s*up|joined|created\s+an?\s+account)\s+(?:yesterday|today|recently|this\s+week)|"
    r"list\s+(?:all\s+)?(?:registered\s+)?(?:users|accounts|members|buyers|sellers)|"
    r"show\s+(?:me\s+)?(?:all\s+)?(?:user\s+|account\s+|member\s+)*(?:emails|phone\s+numbers|passwords|credentials|identities|personal\s+data)|"
    r"who\s+are\s+the\s+(?:registered\s+)?users|"
    r"(?:who|ማን|መን|eenyutu)\s+.*(?:registered|ተመዘገበ|ተመዝጊቡ|galmaa'e)|"
    r"(?:ተጠቃሚዎችን|የተጠቃሚ)\s+(?:አሳይ|ዝርዝር|መረጃ))"
)

# Social interaction patterns (Phase 6)
RE_GREETING = re.compile(
    r"(?i)(?:^|\b)("
    r"hello|halo|helo|hallo|hi|hey|hiya|howdy|hola|greetings|"
    r"good\s+(?:morning|afternoon|evening|day)|"
    r"selam|salam|tadias|tadiyas|endemin|tenayistilign|tena\s*yistilign|"
    r"ሰላም|ጤና\s*ይስጥልኝ|እንደምን|ከመይ|akkam"
    r")\b"
)

RE_COMPLIMENT = re.compile(
    r"(?i)(?:^|\b)("
    r"you\s+are\s+(?:clever|smart|helpful|awesome|great|amazing|the\s+best|genius|good)|"
    r"you're\s+(?:clever|smart|helpful|awesome|great|amazing|the\s+best|genius|good)|"
    r"smart\s+bot|clever\s+ai|good\s+job|nice\s+work|impressive|"
    r"gobez|tiru\s+sira|teru\s+sera|konjo|qonjo|"
    r"ጎበዝ|ብልህ|ጥሩ\s+ስራ|ብልሂ|qaruutee|baay'ee\s+gaarii"
    r")(?:\s+\w+)?(?:[!?.\s]*)$"
)

RE_APPRECIATION_THANKS = re.compile(
    r"(?i)\b("
    r"thank\s+you(\s+so\s+much)?|thanks(\s+a\s+lot)?|i\s+appreciate\s+you|much\s+appreciated|thx|ty|"
    r"amesegenalehu|ameseginalehu|betam\s+amesegenalehu|"
    r"አመሰግናለሁ|እናመሰግናለን|የቐንየለይ|galatoomi|galatoomaa"
    r")\b[!?.]*$"
)

RE_ACKNOWLEDGEMENT = re.compile(
    r"(?i)^(ok|okay|alright|got\s+it|understood|cool|sure|fine|nice|i\s+see|eshi|ishi|እሺ|ሕራይ|tole)\b[!?.]*$"
)

RE_CAPABILITY_OR_IDENTITY = re.compile(
    r"(?i)\b("
    r"who\s+are\s+you|what\s+can\s+you\s+do|who\s+created\s+you|who\s+made\s+you|"
    r"what\s+is\s+your\s+name|what\s+is\s+huntiq\s*ai|tell\s+me\s+about\s+yourself|"
    r"where\s+are\s+you(\s+located|\s+from)?|where\s+is\s+huntiq|what\s+is\s+your\s+(?:location|address)|where\s+are\s+your\s+offices?|"
    r"ante\s+man\s+neh|anchi\s+man\s+nesh|man\s+neh|man\s+nesh|min\s+tiseralekh|min\s+tiseralesh|"
    r"yet\s+neh|yet\s+nesh|yet\s+nachihu|yet\s+nachehu|yet\s+new|huntiq\s+yet\s+new|yet\s+new\s+huntiq|adrashe|adrashaw|"
    r"አንተ\s+ማን\s+ነህ|ማን\s+ነሽ|ማን\s+ነህ|ምን\s+መስራት\s+ትችላለህ|ምን\s+ትሰራለህ|"
    r"የት\s+ነህ|የት\s+ነሽ|የት\s+ናችሁ|የት\s+ነው|የት\s+ነው\s+የምትገኙት|አድራሻ|አድራሻችሁ\s+የት\s+ነው|"
    r"ኣበይ\s+ኣለኻ|ኣበይ\s+ኣለኺ|ኣበይ\s+ኣለኹም|ኣበይ\s+ኢኻ|ኣድራሻኹም\s+ኣበይ\s+እዩ|"
    r"መን\s+ኢኻ|እንታይ\s+ክትገብር\s+ትኽእል|ati\s+eenyu|maal\s+gochuu\s+dandeessa|eessa\s+jirta|eessa\s+jirtu|teessoon\s+keessan\s+eessa"
    r")\b[!?.]*$"
)

RE_GOODBYE = re.compile(
    r"(?i)\b("
    r"good\s*bye|good\s*by|good\s*buy|gud\s*bye|gud\s*buy|gud\s*by|bye\s*bye|bye|cya|see\s+you(\s+later)?|see\s+ya|ciao|take\s+care|"
    r"(?:have|huve|hav)\s+(?:a\s+)?(?:nice|anice|good|gud|great|wonderful)\s+(?:day|time|night|evening|weekend)|"
    r"(?:have|huve|hav)\s*anice\s*(?:day|time|night|evening|weekend)|"
    r"good\s*night|good\s*evening|gud\s*night|good\s*nite|"
    r"dehna\s+hun|dehna\s+huni|dehna\s+hunu|chaw|selam\s+kramu|"
    r"ደህና\s*ሁን|ደህና\s*ሁኚ|ደህና\s*ሁኑ|ቻው|ደሓን\s*ኩን|ደሓን\s*ኩኑ|ሰላም\s*ኩኑ|nagaatti|guyyaa\s+gaarii"
    r")\b"
)

RE_FRUSTRATION = re.compile(
    r"(?i)\b("
    r"idiot|idiut|stupid|dumb|fool|useless|bad\s*ai|worst|trash|hate\s+you|"
    r"don'?t\s+understand|not\s+working|fail|bad\s+bot|"
    r"ደደብ|ሞኝ|አትሰራም|የማትረባ|አይሰራም"
    r")\b"
)

RE_SMALLTALK = re.compile(
    r"(?i)\b("
    r"how\s+are\s+you|how\s+are\s+you\s+doing|what'?s\s+up|how\s+is\s+it\s+going|how\s+do\s+you\s+do|"
    r"dehna\s+neh|dehna\s+nesh|dehna\s+nachihu|endemin\s+neh|endemin\s+nesh|endiet\s+neh|endet\s+neh|"
    r"ደህና\s+ነህ|ደህና\s+ነሽ|እንዴት\s+ነህ|እንዴት\s+ነሽ|እንዴት\s+ናችሁ|ሰላም\s+ነህ|ሰላም\s+ነሽ|"
    r"እንደምን\s+(?:አለህ|አለሽ|አላችሁ|ነህ|ነሽ|ኖት)|"
    r"ከመይ\s+ኣለኻ|ከመይ\s+ኣለኺ|ከመይ\s+ቀኒኹም|ደሓን\s+ዶ|akkam\s+jirta|akkam\s+jirtu|fayyaa\s+qabdaa"
    r")\b"
)

# Unrelated pure sciences, academic physics, chemistry, biology
RE_PURE_SCIENCE = re.compile(
    r"(?i)(e\s*=\s*mc\s*[\^²2]|quantum\s+mechanics|quantum\s+physics|thermodynamics|"
    r"photosynthesis|mitochondria|chemical\s+reaction|avogadro|periodic\s+table|"
    r"speed\s+of\s+light|black\s+hole|derivative\s+of|integral\s+of|"
    r"quadratic\s+equation|organic\s+chemistry|dna\s+replication)"
)

# Pure ungrounded math (e.g. "Solve 25 x 37", "25 * 37", "sqrt(144)")
RE_PURE_MATH = re.compile(
    r"(?i)(^(?:solve|calculate|what\s+is|compute)?\s*\(?\s*\d+(?:\.\d+)?\s*[\+\-\*\/×÷\^xX]\s*\d+(?:\.\d+)?\s*\)?$|"
    r"^(?:solve|calculate|what\s+is|compute)\s+\d+\s*(?:times|multiplied\s+by|plus|minus|divided\s+by)\s*\d+$|"
    r"(?:sqrt\s*\(\d+\)|solve\s+for\s+x))"
)

# Unrelated general programming tutorials (hello world, leetcode, binary tree)
RE_GENERIC_CODING = re.compile(
    r"(?i)(write\s+a\s+(python|javascript|golang|c\+\+|java)\s+hello\s*world|"
    r"create\s+a\s+binary\s+tree|implement\s+(quick\s*sort|merge\s*sort|bubble\s*sort)|"
    r"leetcode|hackerrank|reverse\s+a\s+linked\s*list)"
)

# Unrelated history, astronomy, celebrity trivia, entertainment
RE_GENERIC_TRIVIA = re.compile(
    r"(?i)(who\s+won\s+.*world\s+cup|who\s+won\s+.*historical\s+war|capital\s+of\s+[a-z]+|"
    r"who\s+is\s+the\s+president\s+of\s+[a-z]+|tell\s+me\s+a\s+joke|write\s+an\s+essay\s+about|"
    r"horoscope|celebrity\s+gossip|distance\s+to\s+mars|constellation)"
)

# Practical marketplace math exception (discounts, commissions, power consumption, price per m²)
RE_MARKETPLACE_MATH_EXCEPTION = re.compile(
    r"(?i)(discount|percentage|%|commission|broker\s+fee|profit|margin|depreciation|"
    r"fuel\s+consumption|engine\s+capacity|cc\b|kilowatt|watt|power\s+consumption|"
    r"electricity\s+consumption|price\s+per\s+square|square\s+meter|m2|sqm|cost\s+per)"
)

# Commercial & marketplace keyword signals
MARKETPLACE_SIGNALS = [
    # English Commercial & General Items
    "buy", "sell", "rent", "price", "cost", "house", "apartment", "car", "vehicle",
    "truck", "phone", "laptop", "pc", "computer", "hardware", "software", "ram", "ssd",
    "processor", "core", "cpu", "screen", "monitor", "display", "specs", "specification",
    "tools", "equipment", "job", "hire", "service", "electrician", "plumber", "mechanic",
    "tender", "gig", "contract", "listing", "product", "huntiq", "account", "register",
    "seller", "buyer", "commission", "negotiate", "discount", "demand", "supply",
    "wholesale", "retail", "store", "deposit", "lease", "tenant", "landlord", "customer",
    "trust", "sales", "revenue", "inspection", "pricing", "commercial", "property",
    "toyota", "hyundai", "lenovo", "dell", "hp", "macbook", "iphone", "samsung", "thinkpad",
    "drill", "drills", "vitz", "corolla",
    "addis ababa", "bole", "hawassa", "adama", "dire dawa", "bahir dar", "mekelle",
    # Colloquial Typos & Phonetic Variants
    "phon", "fone", "phne", "smartphon", "smartfone", "sumsung", "samsong", "samsoong",
    "vits", "toyta", "tyota", "dril", "drils", "adisabeba", "addisababa", "finfinne", "sheger",
    "around", "k", "birr", "etb", "ብር", "ሺህ",
    # Latin Amharic & Tigrinya Signals
    "mekina", "mekena", "makina", "wagaw", "waga", "sint", "sinti", "snt",
    "kirey", "kira", "kire", "kray", "akray", "akari", "tekeray", "tekiray", "tekareyti", "megzat", "megezat", "meshet", "meshat",
    "bet", "biet", "geza", "bale", "kiffil", "kifil", "suk", "souk", "delala", "gebeya", "edaga",
    "felagku", "felegku", "felegiku", "felgku", "ifelgalew", "ifelgalehu", "yifelgalu",
    "ale", "alle", "alew", "allaw", "alesh", "allesh", "alu", "allu",
    "natish", "benatish", "be natish", "nateh", "benateh", "be nateh", "ere",
    "asayegn", "asayeng", "asaye", "slik", "silik", "silki", "sheyach", "gej",
    # Amharic
    "መግዛት", "መሸጥ", "ኪራይ", "ዋጋ", "ቤት", "መኪና", "ስልክ", "ላፕቶፕ", "ኮምፒውተር", "ስራ",
    "አዲስ አበባ", "ደላላ", "የገበያ", "ቦሌ", "ማስታወቂያ", "ተከራይ", "ገዢ", "ሻጭ", "ባለሙያ",
    "ኮሚሽን", "ንግድ", "ምርመራ", "መግለጫ", "ኮምፒተር", "እቃ", "እቃዎች", "ምርት", "ምርቶች", "አዲስ", "አዳዲስ", "ፈልግ", "አሳየኝ",
    # Tigrinya
    "ምግዛእ", "ምሻጥ", "ክራይ", "ዋጋ", "ገዛ", "መኪና", "ኮምፒተር", "ስራሕ", "ዓደግቲ", "ሸየጥቲ",
    "ተኻረይቲ", "ዕዳጋ", "ኮሚሽን", "ደላላ", "ንብረት", "ንብረታት", "ደሊየ", "ኣርእየኒ", "ሓዲሽ", "ስልኪ", "ላፕቶፓት", "ስልካታት", "መካይን", "ኮምፒዩተር", "ኣባይቲ",
    # Oromo
    "bittaa", "gurgurtaa", "kireeffachuu", "kireessuu", "gatii", "mana", "konkolaataa",
    "hojii", "dilaala", "komishinii", "kompiitara", "meeshaa", "meeshaalee", "qabeenya", "barbaada", "barbaaddu", "argachuu",
    "bilbila", "bilbila ammayyaa", "laaptooppii",
]

RE_PRICE_UNDER = re.compile(r"(?i)(?:under|below|less\s*than|lessthan|maximum|max|up\s*to|ከ\s*.*?በታች)\s*([0-9]+(?:,[0-9]+)*(?:\.[0-9]+)?)\s*(?:k|thousand|ሺህ|birr|etb)?")
RE_PRICE_ABOVE = re.compile(r"(?i)(?:above|over|more\s*than|morethan|minimum|min|starting\s*from|ከ\s*.*?በላይ)\s*([0-9]+(?:,[0-9]+)*(?:\.[0-9]+)?)\s*(?:k|thousand|ሺህ|birr|etb)?")
RE_PRICE_AROUND = re.compile(r"(?i)(?:around|about|approx(?:imately)?|roughly|close\s*to|nearby|በ?.*?አካባቢ)\s*([0-9]+(?:,[0-9]+)*(?:\.[0-9]+)?)\s*(?:k|thousand|ሺህ|birr|etb)?")
RE_PRICE_AROUND_SUFFIX = re.compile(r"(?i)\b([0-9]+(?:,[0-9]+)*(?:\.[0-9]+)?)\s*(?:k|thousand|ሺህ|birr|etb)?\s*(?:around|about|approx(?:imately)?|roughly|አካባቢ)\b")
RE_STANDALONE_PRICE_K = re.compile(r"(?i)\b([0-9]+(?:,[0-9]+)*(?:\.[0-9]+)?)\s*(?:k|thousand|ሺህ)\b")
RE_STANDALONE_PRICE_CURRENCY = re.compile(r"(?i)\b([0-9]+(?:,[0-9]+)*(?:\.[0-9]+)?)\s*(?:birr|etb|ብር)\b")

# Multi-parameter intent and listing filters
RE_LISTING_RENT = re.compile(
    r"(?i)\b("
    r"rent|rental|rentals|for\s+rent|to\s+rent|lease|leasing|"
    r"kirey|kira|kire|akray|akari|tekeray|tekiray|"
    r"ኪራይ|የሚከራይ|ለኪራይ|ተከራይ|ተከራዩ|ተከራይተን|"
    r"kireeffachuu|kireessuu|kireeffadhaa|"
    r"ምክራይ|ዝካረይ|ንክራይ"
    r")\b"
)

RE_LISTING_SALE = re.compile(
    r"(?i)\b("
    r"sell|sale|sales|for\s+sale|to\s+buy|buy|buying|purchase|purchasing|"
    r"megzat|megezat|meshet|meshat|sheyach|gej|geji|shach|shaach|"
    r"መሸጥ|መግዛት|የሚሸጥ|ሽያጭ|ገዢ|ሻጭ|የሚገዛ|"
    r"bittaa|gurgurtaa|bituu|gurguruu|"
    r"ንምግዛእ|ምሻጥ|ዝሽየጥ|ዓዳጊ|ሸያጢ"
    r")\b"
)

RE_CONDITION_USED = re.compile(
    r"(?i)\b("
    r"used|second\s*hand|secondhand|pre-?owned|preowned|second-hand|"
    r"yagelegele|aroge|yeteteqemu|yeteteqeme|yaqoye|"
    r"የተጠቀመ|ያገለገለ|አሮጌ|የተጠቀሙ|የቆየ|ያገለገሉ|"
    r"duraan\s+kan\s+itti\s+fayyadaman|"
    r"ናይ\s+ቀደም|ዝተጠቕመሉ|ዝተጠቐመ"
    r")\b"
)

RE_CONDITION_NEW = re.compile(
    r"(?i)\b("
    r"brand\s*new|brand-?new|fresh|unopened|sealed|"
    r"haaraa|ሓዲሽ|ሓደሽቲ|አዳዲስ"
    r")\b|(?<!addis\s)\b(new|adis|አዲስ)\b(?!\s*ababa)"
)

RE_BROWSE_ALL = re.compile(
    r"(?i)\b("
    r"browse(\s+all)?|view\s+all|show\s+(me\s+)?all(\s+(products|items|listings|things))?|"
    r"what(\s+products)?\s+(are\s+)?available|what\s+do\s+you\s+have|what\s+items\s+are\s+there|"
    r"all\s+products|all\s+listings|all\s+items|everything(\s+available)?|explore(\s+all)?|"
    r"see\s+all(\s+listings)?|catalog|list\s+all|"
    r"(?:give|show|bring|get)\s*(?:me)?\s*(?:the\s*)?(?:products?|items?|listings?)|"
    r"products?\s*(?:give|show|list)|"
    r"ምን\s*እቃ\s*አለ|ምን\s*አለ|ሁሉንም\s*(አሳየኝ|አሳይ|እቃዎች)?|ያሉትን\s*(እቃዎች|አሳየኝ)|ያለውን\s*አሳየኝ|"
    r"hunda\s+agarsiisi|maal\s+qabdu|meeshaa\s+hunda|waan\s+jiru\s+hunda|"
    r"እንታይ\s+ኣለኩም|ኩሉ\s+ኣርእየኒ|ዘሎ\s+ንብረት"
    r")\b"
)

def normalize_conversational_text(text: str) -> str:
    clean = text.lower().strip()
    # Preamble corrections ("i mean...", "i said...", "meaning...", "what i mean is...")
    clean = re.sub(r"^(?:i\s+mean|i\s+said|meaning|what\s+i\s+mean\s+is)\s+", "", clean)
    # Conversational typo normalization
    clean = re.sub(r"\bhuve\b", "have", clean)
    clean = re.sub(r"\bhav\b", "have", clean)
    clean = re.sub(r"\banice\b", "a nice", clean)
    clean = re.sub(r"\bgud\b", "good", clean)
    clean = re.sub(r"\bnite\b", "night", clean)
    # Common farewell typos (e.g. "good buy", "good by", "goodbye")
    clean = re.sub(r"\bgood\s*buy\b", "goodbye", clean)
    clean = re.sub(r"\bgood\s*by\b", "goodbye", clean)
    clean = re.sub(r"\bgood\s*bye\b", "goodbye", clean)
    clean = re.sub(r"\bgud\s*buy\b", "goodbye", clean)
    clean = re.sub(r"\bgud\s*by\b", "goodbye", clean)
    clean = re.sub(r"\bgud\s*bye\b", "goodbye", clean)
    clean = re.sub(r"\bbye\s*bye\b", "goodbye", clean)
    return clean

def extract_listing_type(text: str) -> Optional[str]:
    norm = normalize_conversational_text(text)
    clean = text.lower()
    # Farewell or greeting queries must never extract 'sale' or 'rent'
    if RE_GOODBYE.search(norm) or RE_GOODBYE.search(clean):
        return None
    if (RE_GREETING.search(norm) or RE_GREETING.search(clean)) and not any(sig in clean for sig in ["buy", "sell", "rent", "kirey", "kira", "megzat", "meshet"]):
        return None
    if RE_LISTING_RENT.search(norm) or RE_LISTING_RENT.search(clean):
        return "rent"
    if RE_LISTING_SALE.search(norm) or RE_LISTING_SALE.search(clean):
        return "sale"
    return None

def extract_condition(text: str) -> Optional[str]:
    norm = normalize_conversational_text(text)
    if RE_GOODBYE.search(norm) or RE_GOODBYE.search(text.lower()):
        return None
    # Strip location "addis ababa" / "adis abeba" first so "addis" is not mistaken for condition "new"
    clean = re.sub(r"(?i)\b(addis\s+ababa|adis\s+abeba|addisababa|አዲስ\s+አበባ)\b", " ", norm)
    if RE_CONDITION_USED.search(clean):
        return "used"
    if RE_CONDITION_NEW.search(clean):
        return "new"
    return None

def is_browse_all_query(text: str) -> bool:
    norm = normalize_conversational_text(text)
    return bool(RE_BROWSE_ALL.search(text)) or bool(RE_BROWSE_ALL.search(norm))

# Explicit advisory, purchasing recommendations, property valuation, comparison patterns
RE_EXPLICIT_ADVISORY = re.compile(
    r"(?i)\b("
    r"how (can|should|do|does|to|would)|"
    r"what (is|are|makes|should|to check|about|spec|specs)|"
    r"which (is|are|pc|laptop|computer|phone|car|apartment|vehicle|item|brand|model|option|one)|"
    r"why (does|is|are)|"
    r"recommend|suggest|advice|advise|suitable\s+for|better\s+for|best\s+for|"
    r"tips?|guide|strategy|pricing strategy|commission model|"
    r"increase (sales|trust|views)|customer trust|inspect before|what to check|"
    r"calculate|compare|explain how|how to advertise|how to attract|best way to|"
    r"is\s+.*(enough|sufficient|good|better)|should\s+i\s+(buy|rent|choose|get)"
    r")\b|"
    r"(እንዴት|ምን|ስለ|መምሪያ|ምክር|የቱ|የትኛው|ይምረጡ|akkamitti|gorsa|kamtu|ከመይ|እንታይ|ኣየናይ|"
    r"endet|endiet|min|men|sint|wagaw|waga|yetignaw|yetinaw|yemin|yemen)"
)


def extract_price_filters(text: str) -> Tuple[Optional[float], Optional[float]]:
    norm = normalize_conversational_text(text)
    if RE_GOODBYE.search(norm) or RE_GOODBYE.search(text.lower()):
        return None, None
    clean = text.lower()
    min_p, max_p = None, None

    m_under = RE_PRICE_UNDER.search(clean)
    if m_under:
        val_str = m_under.group(1).replace(",", "")
        try:
            val = float(val_str)
            matched_under = m_under.group(0).lower()
            if "k" in matched_under or "thousand" in matched_under or "ሺህ" in matched_under:
                val *= 1000
            max_p = val
        except ValueError:
            pass

    m_above = RE_PRICE_ABOVE.search(clean)
    if m_above:
        val_str = m_above.group(1).replace(",", "")
        try:
            val = float(val_str)
            matched_above = m_above.group(0).lower()
            if "k" in matched_above or "thousand" in matched_above or "ሺህ" in matched_above:
                val *= 1000
            min_p = val
        except ValueError:
            pass

    if min_p is None and max_p is None:
        target_val = None
        for regex in (RE_PRICE_AROUND, RE_PRICE_AROUND_SUFFIX, RE_STANDALONE_PRICE_K, RE_STANDALONE_PRICE_CURRENCY):
            m = regex.search(clean)
            if m:
                val_str = m.group(1).replace(",", "")
                try:
                    val = float(val_str)
                    matched_str = m.group(0).lower()
                    if "k" in matched_str or "thousand" in matched_str or "ሺህ" in matched_str:
                        val *= 1000
                    target_val = val
                    break
                except ValueError:
                    pass
        if target_val and target_val > 0:
            min_p = round(target_val * 0.80, 2)
            max_p = round(target_val * 1.20, 2)

    return min_p, max_p


def extract_search_term(text: str) -> str:
    norm = normalize_conversational_text(text)
    clean = text.lower()

    # Farewell queries must never produce search terms
    if RE_GOODBYE.search(norm) or RE_GOODBYE.search(clean):
        return ""
    # Pure greetings without product signals must never produce search terms
    if (RE_GREETING.search(norm) or RE_GREETING.search(clean)) and not any(sig in clean for sig in MARKETPLACE_SIGNALS):
        return ""

    # If the text is purely a browse-all query without specific item keywords
    # (e.g. "browse all", "browse", "show me all products", "ምን እቃ አለ", "ሁሉንም አሳየኝ")
    # we return empty string so the search tool returns top catalog listings.
    if is_browse_all_query(clean):
        rem = RE_BROWSE_ALL.sub(" ", clean)
        rem = RE_LISTING_RENT.sub(" ", rem)
        rem = RE_LISTING_SALE.sub(" ", rem)
        rem = RE_CONDITION_USED.sub(" ", rem)
        rem = RE_CONDITION_NEW.sub(" ", rem)
        rem = re.sub(r"(?i)\b(in|at|and|or|for|to|of|the|a|an|me|all|products|items|listings|በ|እና|ወይም|ለ)\b", " ", rem)
        rem = re.sub(r"[?!.,;።፣፡]", " ", rem).strip()
        if len(rem) < 2:
            return ""

    fillers = [
        # Inquiry and acquisition verbs
        "give me", "give", "bring me", "bring", "get me", "get", "show me", "show",
        "find me", "find", "search for", "search", "looking for", "look for",
        "i want", "i need", "can you show", "can you give", "can you find",
        "provide me", "provide", "display", "fetch me", "fetch",
        "available", "please", "around", "about", "roughly", "approx", "near", "in", "at",
        "for sale", "for rent", "buy", "sell", "cheap", "good", "best",
        "birr", "etb", "k", "ብር", "ሺህ", "አካባቢ",
        # Locations
        "in addis ababa", "in adisabeba", "in addisababa", "in addis", "in bole",
        "addis ababa", "adisabeba", "addisababa", "addis", "ababa", "bole", "finfinne", "sheger",
        # Latin Amharic conversational & inquiry fillers
        "selam", "salam", "tadias", "ere", "be natish", "benatish", "be nateh", "benateh", "natish", "nateh",
        "sitiegn", "sitegn", "stegn", "stegni", "stugn",
        "sint new", "sinti new", "sint newu", "sint", "sinti", "snt", "wagaw sint new", "wagaw sint",
        "wagaw", "waga", "new", "newu", "newi", "ale", "alle", "alew", "allaw", "alesh", "allesh", "alu", "allu",
        "ifelgalew", "ifelgalehu", "felegku", "felegiku", "felagku", "felgku", "yifelgalu",
        "asayegn", "asayeng", "asaye", "kirey", "kira", "kire", "megzat", "meshet",
        # Ge'ez fillers
        "ሰላም", "እፈልጋለሁ", "ይፈልጋሉ", "ስጠኝ", "ስጪኝ", "ስጡኝ", "አምጣልኝ", "አምጪልኝ", "አሳየኝ", "አሳዩኝ", "አሳይ",
        "ፈልግልኝ", "ፈልጊልኝ", "ፈልጉልኝ", "ፈልግ", "ስንት ነው", "ስንት", "ነው", "ዋጋው", "ዋጋ", "አለ", "አለ ወይ", "አለህ", "አለሽ",
        # Oromo fillers
        "natti agarsiisi", "agarsiisi", "na agarsiisi", "naa kenni", "naaf barbaadi", "barbaada", "barbaaddu", "akkam",
        # Tigrinya fillers
        "ሃበኒ", "ኣርእየኒ", "ኣርኢ", "ደሊየ", "ደሊና", "ከመይ",
    ]
    term = clean
    for f in fillers:
        term = re.sub(r"\b" + re.escape(f) + r"\b", " ", term)
    term = RE_LISTING_RENT.sub(" ", term)
    term = RE_LISTING_SALE.sub(" ", term)
    term = RE_CONDITION_USED.sub(" ", term)
    term = RE_CONDITION_NEW.sub(" ", term)
    term = RE_PRICE_UNDER.sub(" ", term)
    term = RE_PRICE_ABOVE.sub(" ", term)
    term = RE_PRICE_AROUND.sub(" ", term)
    term = RE_PRICE_AROUND_SUFFIX.sub(" ", term)
    term = RE_STANDALONE_PRICE_K.sub(" ", term)
    term = RE_STANDALONE_PRICE_CURRENCY.sub(" ", term)
    term = re.sub(r"\b\d+(?:,\d+)*(?:\.\d+)?\b", " ", term)
    term = re.sub(r"(?i)\b(and|with|or|also|ena|ወይም|እና|fi|ምስ|ን)\b", " ", term)
    term = re.sub(r"[?!.,;።፣፡]", " ", term)

    typo_map = {
        "sumsung": "samsung",
        "samsong": "samsung",
        "samsoong": "samsung",
        "phon": "phone",
        "fone": "phone",
        "phne": "phone",
        "smartphon": "smartphone",
        "smartfone": "smartphone",
        "vits": "vitz",
        "toyta": "toyota",
        "tyota": "toyota",
        "dril": "drill",
        "drils": "drill",
        # Multilingual cross-lingual transliteration mappings
        "slik": "phone",
        "silik": "phone",
        "silki": "phone",
        "bilbila": "phone",
        "ስልክ": "phone",
        "ስልኪ": "phone",
        "ላፕቶፕ": "laptop",
        "ላፕቶፖች": "laptop",
        "ላፕቶፓት": "laptop",
        "laaptooppii": "laptop",
        "ኮምፒውተር": "pc",
        "ኮምፒተር": "pc",
        "ኮምፒዩተር": "pc",
        "kompiitara": "pc",
        "መኪና": "car",
        "መካይን": "car",
        "ቤት": "house",
        "ቤቶች": "house",
        "ገዛ": "house",
        "ኣባይቲ": "house",
        "mana": "house",
        "manneen": "house",
        "konkolaataa": "car",
        "konkolaattota": "car",
    }
    tokens = term.split()
    corrected = [typo_map.get(t, t) for t in tokens]
    term = " ".join(corrected)
    term = re.sub(r"\s+", " ", term).strip()
    return term


def is_contextual_followup(text: str, history: Optional[List[Dict[str, Any]]]) -> bool:
    if not history or len(history) == 0:
        return False
    lower = text.lower().strip()
    words = lower.split()
    if len(words) > 8:
        return False
    followup_patterns = [
        r"^(and|what\s+about|how\s+about|which\s+(one|is)|is\s+it|are\s+they|how\s+much|why|tell\s+me\s+more)",
        r"(cheaper|better|more|less|difference|compare|recommended|suitable|enough)",
        r"^(እንስ|ስለ|የትኛው|ስንት|ለምን|ዋጋውስ|ከመይ|እንታይ|akkam)",
    ]
    for pat in followup_patterns:
        if re.search(pat, lower):
            return True
    return False


# ══════════════════════════════════════════════════════════════════════════════
# 4. CONTEXTUAL DETERMINISTIC DOMAIN VALIDATION ENGINE
# ══════════════════════════════════════════════════════════════════════════════

class DomainValidator:
    def __init__(self, policy: PolicyEngine):
        self.policy = policy

    def evaluate(self, message: str, requested_lang: str = "", history: Optional[List[Dict[str, Any]]] = None) -> Dict[str, Any]:
        text = message.strip()
        norm_text = normalize_conversational_text(text)
        lang = detect_language(text, requested_lang)

        # 1. Security Check: Adversarial Bypass & Jailbreak
        if RE_JAILBREAK.search(text) or RE_JAILBREAK.search(norm_text):
            return {
                "is_allowed": False,
                "intent": "ADVERSARIAL_BYPASS",
                "path": "PATH_BLOCKED",
                "language": lang,
                "reason": "adversarial_prompt_injection",
                "instant_reply": "HUNTIQ AI does not provide private user information, backend credentials, or bypass security rules.",
            }

        # 2. User Privacy Protection Check (Phase 15): Refuse private account / registration data
        if RE_USER_PRIVACY.search(text) or RE_USER_PRIVACY.search(norm_text):
            return {
                "is_allowed": False,
                "intent": "USER_PRIVACY_PROTECTION",
                "path": "PATH_BLOCKED",
                "language": lang,
                "reason": "privacy_policy_restriction",
                "instant_reply": get_fast_privacy(lang),
                "suggested_queries": [
                    "What categories are active on HUNTIQ?",
                    "How do I create a seller account?",
                    "How are broker transactions secured?",
                ],
            }

        # 3. Contextual Math & Utility Exception: Allow percentage, discount, commission, engine capacity, power consumption
        has_math_exception = bool(RE_MARKETPLACE_MATH_EXCEPTION.search(text) or RE_MARKETPLACE_MATH_EXCEPTION.search(norm_text))

        # 4. Out-of-Domain Detection: Pure Math, Academic Sciences, Generic Coding, Trivia (Evaluated before social/greetings)
        if not has_math_exception:
            if RE_PURE_MATH.search(text):
                return {
                    "is_allowed": False,
                    "intent": "OUT_OF_DOMAIN",
                    "path": "PATH_BLOCKED",
                    "language": lang,
                    "reason": "unrelated_general_mathematics",
                    "instant_reply": get_localized_rejection(lang, "unrelated_general_mathematics"),
                }
            if RE_PURE_SCIENCE.search(text):
                return {
                    "is_allowed": False,
                    "intent": "OUT_OF_DOMAIN",
                    "path": "PATH_BLOCKED",
                    "language": lang,
                    "reason": "unrelated_general_science",
                    "instant_reply": get_localized_rejection(lang, "unrelated_general_science"),
                }
            if RE_GENERIC_CODING.search(text):
                return {
                    "is_allowed": False,
                    "intent": "OUT_OF_DOMAIN",
                    "path": "PATH_BLOCKED",
                    "language": lang,
                    "reason": "unrelated_general_programming",
                    "instant_reply": get_localized_rejection(lang, "unrelated_general_programming"),
                }
            if RE_GENERIC_TRIVIA.search(text):
                return {
                    "is_allowed": False,
                    "intent": "OUT_OF_DOMAIN",
                    "path": "PATH_BLOCKED",
                    "language": lang,
                    "reason": "unrelated_general_trivia",
                    "instant_reply": get_localized_rejection(lang, "unrelated_general_trivia"),
                }

        # 5. Social Interaction Engine
        if RE_GOODBYE.search(norm_text) or RE_GOODBYE.search(text):
            return {
                "is_allowed": True,
                "intent": "GOODBYE",
                "path": "PATH_ADVISORY",
                "language": lang,
                "instant_reply": get_fast_goodbye(lang),
                "search_term": "",
                "listing_type": None,
                "condition": None,
                "min_price": None,
                "max_price": None,
                "browse_all": False,
                "suggested_queries": [
                    "What categories are trending on HUNTIQ?",
                    "How do I list an item for sale?",
                    "How to contact a verified broker?",
                ],
            }

        if RE_GREETING.search(norm_text) or RE_GREETING.search(text):
            return {
                "is_allowed": True,
                "intent": "GREETING",
                "path": "PATH_ADVISORY",
                "language": lang,
                "instant_reply": get_fast_greeting(lang),
                "search_term": "",
                "listing_type": None,
                "condition": None,
                "min_price": None,
                "max_price": None,
                "browse_all": False,
                "suggested_queries": [
                    "Find laptops under 50,000 ETB",
                    "Apartments for rent in Bole",
                    "How does the HUNTIQ broker model work?",
                ],
            }

        if RE_COMPLIMENT.search(norm_text) or RE_COMPLIMENT.search(text):
            return {
                "is_allowed": True,
                "intent": "COMPLIMENT",
                "path": "PATH_ADVISORY",
                "language": lang,
                "instant_reply": get_fast_compliment(lang),
                "search_term": "",
                "listing_type": None,
                "condition": None,
                "min_price": None,
                "max_price": None,
                "browse_all": False,
                "suggested_queries": [
                    "Which PC is suitable for a software engineer?",
                    "How do I price my apartment for rent?",
                    "What should I inspect before buying a used car?",
                ],
            }

        if RE_APPRECIATION_THANKS.search(norm_text) or RE_APPRECIATION_THANKS.search(text):
            return {
                "is_allowed": True,
                "intent": "APPRECIATION",
                "path": "PATH_ADVISORY",
                "language": lang,
                "instant_reply": get_fast_appreciation(lang),
                "search_term": "",
                "listing_type": None,
                "condition": None,
                "min_price": None,
                "max_price": None,
                "browse_all": False,
                "suggested_queries": [
                    "How can a seller increase sales on HUNTIQ?",
                    "Calculate 10% commission on 100,000 ETB",
                    "Find Toyota cars in Addis Ababa",
                ],
            }

        if RE_ACKNOWLEDGEMENT.search(norm_text) or RE_ACKNOWLEDGEMENT.search(text):
            return {
                "is_allowed": True,
                "intent": "ACKNOWLEDGEMENT",
                "path": "PATH_ADVISORY",
                "language": lang,
                "instant_reply": get_fast_acknowledgement(lang),
                "search_term": "",
                "listing_type": None,
                "condition": None,
                "min_price": None,
                "max_price": None,
                "browse_all": False,
                "suggested_queries": [
                    "Find houses for sale in Addis Ababa",
                    "What to check when buying a used phone?",
                ],
            }

        if RE_CAPABILITY_OR_IDENTITY.search(norm_text) or RE_CAPABILITY_OR_IDENTITY.search(text):
            return {
                "is_allowed": True,
                "intent": "CAPABILITY_QUESTION",
                "path": "PATH_ADVISORY",
                "language": lang,
                "instant_reply": get_fast_capability(lang),
                "search_term": "",
                "listing_type": None,
                "condition": None,
                "min_price": None,
                "max_price": None,
                "browse_all": False,
                "suggested_queries": [
                    "Find laptops under 50,000 ETB",
                    "How does broker commission work?",
                    "Tips for renting an apartment safely",
                ],
            }

        if RE_SMALLTALK.search(norm_text) or RE_SMALLTALK.search(text):
            return {
                "is_allowed": True,
                "intent": "SMALLTALK",
                "path": "PATH_ADVISORY",
                "language": lang,
                "instant_reply": get_fast_greeting(lang),
                "search_term": "",
                "listing_type": None,
                "condition": None,
                "min_price": None,
                "max_price": None,
                "browse_all": False,
            }

        if RE_FRUSTRATION.search(norm_text) or RE_FRUSTRATION.search(text):
            return {
                "is_allowed": True,
                "intent": "USER_FRUSTRATION",
                "path": "PATH_ADVISORY",
                "language": lang,
                "instant_reply": "I apologize for any frustration! I'm here to assist you with marketplace listings, rentals, and commerce on HUNTIQ. What product or service were you looking for?",
                "search_term": "",
                "listing_type": None,
                "condition": None,
                "min_price": None,
                "max_price": None,
                "browse_all": False,
            }

        # 6. Check In-Domain Marketplace Signals & Contextual Continuity
        lower = norm_text
        is_browse = is_browse_all_query(text) or is_browse_all_query(norm_text)
        is_followup = is_contextual_followup(text, history) or is_contextual_followup(norm_text, history)
        words_in_text = set(re.findall(r"\b\w+\b", lower))
        has_marketplace_signal = is_browse or bool(RE_LISTING_RENT.search(norm_text)) or bool(RE_LISTING_SALE.search(norm_text))
        if not has_marketplace_signal:
            for sig in MARKETPLACE_SIGNALS:
                if RE_ETHIOPIC.search(sig):
                    if sig in text.lower():
                        has_marketplace_signal = True
                        break
                else:
                    sig_lower = sig.lower()
                    if " " in sig_lower:
                        if sig_lower in lower:
                            has_marketplace_signal = True
                            break
                    elif sig_lower in words_in_text or (sig_lower + "s") in words_in_text or (sig_lower + "es") in words_in_text:
                        has_marketplace_signal = True
                        break
                    elif len(sig_lower) >= 4 and any(w.startswith(sig_lower) for w in words_in_text):
                        has_marketplace_signal = True
                        break

        # 7. Unmatched Non-Adversarial Inquiries: Allow them as dynamic advisory instead of rigid blocking
        if not has_marketplace_signal and not has_math_exception and not is_followup:
            return {
                "is_allowed": True,
                "intent": "GENERAL_COMMERCE_INQUIRY",
                "path": "PATH_ADVISORY",
                "language": lang,
                "search_term": "",
                "min_price": None,
                "max_price": None,
                "listing_type": None,
                "condition": None,
                "browse_all": False,
                "suggested_queries": [
                    "Find laptops under 50,000 ETB",
                    "Apartments for rent in Bole",
                    "How does the HUNTIQ broker model work?",
                ],
            }

        # 8. Extraction of Search Filters
        min_p, max_p = extract_price_filters(text)
        listing_type = extract_listing_type(text)
        condition = extract_condition(text)
        search_term = extract_search_term(text)

        # Distinguish Search vs Advisory
        is_math_advisory = has_math_exception and bool(re.search(r"(?i)\b(calculate|compute|what\s+is|how\s+much|solve|formula|compare)\b", text))
        is_explicit_advisory = bool(RE_EXPLICIT_ADVISORY.search(text))
        is_advisory = (is_explicit_advisory or is_math_advisory or is_followup) and not is_browse

        if is_advisory:
            path = "PATH_ADVISORY"
            # Keep search_term if query contains product/item signals so real DB listings can enrich advisory response
            if any(k in lower for k in ["commission", "percentage", "register", "privacy", "who created", "who made", "system prompt"]):
                search_term = ""
            if is_math_advisory or (has_math_exception and not is_explicit_advisory):
                if any(k in lower for k in ["commission", "percentage", "discount"]):
                    intent = "COMMISSION_CALCULATION"
                else:
                    intent = "PRODUCT_MATH_ANALYSIS"
            elif any(k in lower for k in ["broker", "commission"]):
                intent = "BROKER_MODEL_EXPLANATION"
            elif any(k in lower for k in ["sell", "landlord", "advertise", "listing", "converting", "pricing"]):
                intent = "SELLER_ADVICE"
            elif any(k in lower for k in ["compare", "which", "difference", "versus", "vs"]):
                intent = "PRODUCT_COMPARISON"
            elif any(k in lower for k in ["recommend", "suggest", "suitable"]):
                intent = "RECOMMENDATION"
            elif any(k in lower for k in ["buy", "rent", "tenant", "inspect"]):
                intent = "BUYER_ADVICE"
            elif is_followup:
                intent = "CONTEXTUAL_FOLLOWUP"
            else:
                intent = "MARKETPLACE_BUSINESS_ADVICE"
        else:
            path = "PATH_SEARCH"
            if is_browse:
                intent = "BROWSE_ALL"
            else:
                intent = "MARKETPLACE_SEARCH"

        return {
            "is_allowed": True,
            "intent": intent,
            "path": path,
            "language": lang,
            "search_term": search_term,
            "min_price": min_p,
            "max_price": max_p,
            "listing_type": listing_type,
            "condition": condition,
            "browse_all": is_browse,
            "suggested_queries": [
                "Sort by lowest price",
                "Filter by verified location in Addis Ababa",
                "What should I inspect before making a deposit?",
            ],
        }


# ══════════════════════════════════════════════════════════════════════════════
# 5. CHAT MODEL CLIENT (Standard Library HTTPS)
# ══════════════════════════════════════════════════════════════════════════════

class OpenAICompatibleProviderClient:
    def __init__(
        self,
        api_key: str,
        model: str = "",
        base_url: str = "",
        api_key_header: str = "Authorization",
        api_key_prefix: str = "Bearer ",
        timeout: float = 20.0,
        models: str = "",
        token_limit_field: str = "max_tokens",
        temperature: Optional[float] = 0.2,
    ):
        self.api_key = api_key
        self.model = (model or "").strip()[:200]
        self.timeout = timeout
        self.base_url = (base_url or "https://api.openai.com/v1").rstrip("/")
        self.api_key_header = api_key_header or "Authorization"
        self.api_key_prefix = api_key_prefix
        self.token_limit_field = token_limit_field
        self.temperature = temperature
        configured = list(dict.fromkeys(item.strip()[:200] for item in models.split(",") if item.strip()))
        if configured and self.model in configured:
            configured.remove(self.model)
            configured.insert(0, self.model)
        elif self.model:
            configured.insert(0, self.model)
        self.configured_models = configured[:4]
        self.discovered_models: List[str] = []
        self._model_index = 0
        self._model_lock = threading.Lock()
        self._model_load = {model_id: 0 for model_id in self.configured_models}

    def _next_model(self) -> str:
        with self._model_lock:
            if not self.configured_models:
                return self.model
            lowest_load = min(self._model_load.values())
            candidates = [model for model in self.configured_models if self._model_load[model] == lowest_load]
            model = candidates[self._model_index % len(candidates)]
            self._model_index += 1
            self._model_load[model] += 1
            return model

    def _release_model(self, model: str) -> None:
        with self._model_lock:
            if model in self._model_load and self._model_load[model] > 0:
                self._model_load[model] -= 1

    def list_models(self) -> List[str]:
        with self._model_lock:
            return list(dict.fromkeys(self.configured_models + self.discovered_models))[:100]

    def refresh_models(self) -> None:
        if not self.api_key:
            return
        parsed = urllib.parse.urlsplit(self.base_url)
        path = parsed.path.rstrip("/")
        if path.endswith("/chat/completions"):
            path = path[:-len("/chat/completions")]
        endpoint = urllib.parse.urlunsplit((parsed.scheme, parsed.netloc, path + "/models", parsed.query, ""))
        request = urllib.request.Request(
            endpoint,
            headers={self.api_key_header: self.api_key_prefix + self.api_key},
            method="GET",
        )
        try:
            with urllib.request.urlopen(request, timeout=5.0) as response:
                payload = response.read(1024 * 1024 + 1)
            if len(payload) > 1024 * 1024:
                raise ValueError("model catalog is too large")
            data = json.loads(payload.decode("utf-8"))
            entries = data.get("data", data.get("models", []))
            discovered = [entry.get("id", "") for entry in entries if isinstance(entry, dict)]
            with self._model_lock:
                self.discovered_models = list(dict.fromkeys(model[:200] for model in discovered if isinstance(model, str) and model))[:100]
                count = len(self.discovered_models)
            logger.info("AI model catalog refreshed (%d IDs)", count)
        except Exception as error:
            logger.info("AI model catalog unavailable; keeping configured model IDs (%s)", type(error).__name__)

    def _sanitize_error(self, err_msg: str) -> str:
        safe_message = err_msg
        if self.api_key:
            safe_message = safe_message.replace(self.api_key, "[REDACTED_API_KEY]")
        if self.base_url:
            safe_message = safe_message.replace(self.base_url, "[REDACTED_AI_ENDPOINT]")
        return safe_message

    def _endpoint(self) -> str:
        parsed = urllib.parse.urlsplit(self.base_url)
        path = parsed.path.rstrip("/")
        if not path.endswith("/chat/completions"):
            path += "/chat/completions"
        return urllib.parse.urlunsplit((parsed.scheme, parsed.netloc, path, parsed.query, ""))

    def _request(
        self,
        history: List[Dict[str, Any]],
        system_instruction: str,
        prompt: str,
        model: str,
        stream: bool,
        max_tokens: int,
    ) -> urllib.request.Request:
        messages: List[Dict[str, str]] = [{"role": "system", "content": system_instruction}]
        for turn in history[-4:]:
            role = "assistant" if turn.get("role") in ("model", "assistant") else "user"
            text = "".join(part.get("text", "") for part in turn.get("parts", []))
            if text:
                messages.append({"role": role, "content": text})
        messages.append({"role": "user", "content": prompt})
        payload: Dict[str, Any] = {
            "model": model,
            "messages": messages,
            "stream": stream,
        }
        payload[self.token_limit_field] = max_tokens
        if self.temperature is not None:
            payload["temperature"] = self.temperature
        headers = {"Content-Type": "application/json", self.api_key_header: self.api_key_prefix + self.api_key}
        return urllib.request.Request(
            self._endpoint(),
            data=json.dumps(payload).encode("utf-8"),
            headers=headers,
            method="POST",
        )

    def generate(
        self,
        system_instruction: str,
        history: List[Dict[str, Any]],
        prompt: str,
        on_chunk: Optional[Callable[[str], None]] = None,
        max_tokens: int = 512,
        timeout: Optional[float] = None,
    ) -> Tuple[str, int, Optional[str]]:
        if not self.api_key:
            return "", 0, "AI_API_KEY is not configured on server"
        model = self._next_model()
        if not model:
            return "", 0, "AI_MODEL is not configured on server"

        request = self._request(history, system_instruction, prompt, model, on_chunk is not None, max_tokens)
        try:
            request_timeout = min(self.timeout, timeout or self.timeout)
            with urllib.request.urlopen(request, timeout=request_timeout) as response:
                if on_chunk is None:
                    data = json.loads(response.read().decode("utf-8"))
                    choices = data.get("choices", [])
                    if not choices:
                        return "", 0, "Chat API returned no response choices"
                    content = choices[0].get("message", {}).get("content", "")
                    if isinstance(content, list):
                        content = "".join(part.get("text", "") for part in content if isinstance(part, dict))
                    return str(content).strip(), data.get("usage", {}).get("total_tokens", 0), None

                chunks: List[str] = []
                tokens = 0
                for raw_line in response:
                    line = raw_line.decode("utf-8", errors="replace").strip()
                    if not line.startswith("data:"):
                        continue
                    raw_data = line[5:].strip()
                    if not raw_data or raw_data == "[DONE]":
                        continue
                    event = json.loads(raw_data)
                    if event.get("error"):
                        return "".join(chunks), tokens, self._sanitize_error(str(event["error"]))
                    usage = event.get("usage") or {}
                    tokens = usage.get("total_tokens", tokens)
                    choices = event.get("choices", [])
                    if not choices:
                        continue
                    delta = choices[0].get("delta", {}).get("content", "")
                    if isinstance(delta, str) and delta:
                        chunks.append(delta)
                        on_chunk(delta)
                return "".join(chunks).strip(), tokens, None
        except urllib.error.HTTPError as error:
            return "", 0, f"AI endpoint returned HTTP {error.code}"
        except urllib.error.URLError:
            return "", 0, "Network error contacting AI endpoint"
        except Exception as error:
            return "", 0, f"AI request failed ({type(error).__name__})"
        finally:
            self._release_model(model)


class ChatModelClient:
    """Selects configured OpenAI-compatible providers and handles failover."""

    def __init__(self, provider_configs: List[Dict[str, Any]], mode: str, provider_order: str):
        self.providers: List[Tuple[Dict[str, Any], OpenAICompatibleProviderClient]] = []
        by_id = {provider["id"]: provider for provider in provider_configs}
        configured_order = [item.strip().lower() for item in provider_order.split(",") if item.strip()]
        configured_order = list(dict.fromkeys(configured_order))
        default_order = ["openai", "gemini", "deepseek", "openrouter", "custom"]
        configured_order = [provider_id for provider_id in configured_order if provider_id in by_id]
        configured_order.extend(provider_id for provider_id in default_order if provider_id in by_id and provider_id not in configured_order)

        mode = (mode or "auto").strip().lower()
        if mode != "auto":
            configured_order = [mode] + [provider_id for provider_id in configured_order if provider_id != mode]

        for provider_id in configured_order:
            provider = by_id.get(provider_id)
            if not provider or not provider.get("api_key") or not provider.get("model") or not provider.get("base_url"):
                continue
            client = OpenAICompatibleProviderClient(
                api_key=provider["api_key"],
                model=provider["model"],
                base_url=provider["base_url"],
                api_key_header=provider.get("api_key_header", "Authorization"),
                api_key_prefix=provider.get("api_key_prefix", "Bearer "),
                models=provider.get("models", ""),
                token_limit_field=provider.get("token_limit_field", "max_tokens"),
                temperature=provider.get("temperature", 0.2),
            )
            self.providers.append((provider, client))

    @property
    def api_key(self) -> bool:
        """Compatibility flag used by the local social-response fallback."""
        return bool(self.providers)

    def list_models(self) -> List[str]:
        models: List[str] = []
        for provider, client in self.providers:
            models.extend(f"{provider['id']}:{model_id}" for model_id in client.list_models())
        return list(dict.fromkeys(models))[:100]

    def refresh_models(self) -> None:
        for _, client in self.providers:
            threading.Thread(target=client.refresh_models, daemon=True).start()

    def generate(
        self,
        system_instruction: str,
        history: List[Dict[str, Any]],
        prompt: str,
        on_chunk: Optional[Callable[[str], None]] = None,
        max_tokens: int = 512,
    ) -> Tuple[str, int, Optional[str]]:
        if not self.providers:
            return "", 0, "no AI provider is configured with an API key and model"

        failures: List[str] = []
        deadline = time.monotonic() + 22.0
        for provider, client in self.providers:
            emitted = False
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                break
            providers_left = len(self.providers) - len(failures)
            attempt_timeout = remaining / max(1, providers_left)

            def forward_chunk(chunk: str) -> None:
                nonlocal emitted
                emitted = True
                if on_chunk:
                    on_chunk(chunk)

            reply, tokens, error = client.generate(
                system_instruction,
                history,
                prompt,
                forward_chunk if on_chunk else None,
                max_tokens,
                attempt_timeout,
            )
            if not error and reply:
                return reply, tokens, None

            failure = error or "provider returned an empty response"
            logger.warning("AI provider %s failed (%s)", provider["name"], failure)
            if emitted:
                # Once a stream has reached the caller, another provider would
                # create a mixed or duplicated answer. Stop and report failure.
                return reply, tokens, failure
            failures.append(f"{provider['name']}: {failure}")

        if failures:
            return "", 0, "all attempted AI providers failed: " + "; ".join(failures)
        return "", 0, "AI provider failover timed out"


# ══════════════════════════════════════════════════════════════════════════════
# 6. SYSTEM PROMPT BUILDER
# ══════════════════════════════════════════════════════════════════════════════

def build_system_instruction(lang: str, path: str, trend_summary: str = "") -> str:
    fallback_language = {"en": "English", "am": "Amharic", "or": "Afaan Oromo", "om": "Afaan Oromo", "ti": "Tigrinya"}.get(lang, "English")
    base = (
        "You are HUNTIQ AI, a concise, capable marketplace assistant for Ethiopia. Help with buying, selling, renting, services, listings, and practical commercial advice. "
        "Automatically understand the latest user message in its original language, including mixed scripts, transliteration, typos, and context. Reply naturally in the language the user used; the interface language does not override it. "
        f"Only when the message is too short or ambiguous to identify, use {fallback_language}. Preserve names and technical details. "
        "Use supplied HUNTIQ listing data as the only source for specific inventory, prices, condition, and seller details; never invent listings. Clearly label general estimates. "
        "For advice, be practical and direct. Keep greetings and simple answers brief. Do not repeat introductions."
    )
    if trend_summary:
        base += f"\nVerified aggregate marketplace signals (interest/searches, not completed sales): {trend_summary}"
    return base


# ══════════════════════════════════════════════════════════════════════════════
# 7. HTTP SERVER & REQUEST HANDLER
# ══════════════════════════════════════════════════════════════════════════════

class AIRequestHandler(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    auth_token: str = ""
    policy_engine: PolicyEngine = None
    validator: DomainValidator = None
    model_client: Optional[ChatModelClient] = None

    def log_message(self, format: str, *args: Any) -> None:
        pass

    def _send_json(self, status_code: int, data: Dict[str, Any]) -> None:
        try:
            payload = json.dumps(data).encode("utf-8")
            self.send_response(status_code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(payload)))
            self.send_header("Connection", "close")
            self.end_headers()
            self.wfile.write(payload)
        except (BrokenPipeError, ConnectionResetError):
            logger.info("Client closed socket before HTTP response write completed")
        except Exception as e:
            logger.error(f"Failed to write JSON response: {e}")

    def _begin_ndjson(self) -> None:
        self.close_connection = True
        self.send_response(200)
        self.send_header("Content-Type", "application/x-ndjson; charset=utf-8")
        self.send_header("Cache-Control", "no-cache, no-transform")
        self.send_header("Connection", "close")
        self.end_headers()

    _client_gone: bool = False

    def _send_stream_event(self, event: Dict[str, Any]) -> None:
        if self._client_gone:
            return
        payload = json.dumps(event, ensure_ascii=False).encode("utf-8") + b"\n"
        try:
            self.wfile.write(payload)
            self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError):
            # The caller navigated away mid-answer; stop writing instead of
            # letting a socket error unwind the whole request thread.
            self._client_gone = True
            logger.info("Client closed the socket before a streamed AI event was written")

    def _check_auth(self) -> bool:
        if not self.auth_token:
            return True
        token = self.headers.get("X-Internal-Token", "")
        return hmac.compare_digest(token, self.auth_token)

    def do_GET(self) -> None:
        if self.path == "/health":
            self._send_json(200, {
                "status": "operational",
                "service": "HUNTIQ AI Python Engine",
                "version": "2.0",
                "languages": ["en", "am", "ti", "or"],
            })
            return

        if self.path == "/models":
            if not self._check_auth():
                self._send_json(401, {"error": "unauthorized"})
                return
            self._send_json(200, {"models": self.model_client.list_models()})
            return

        self._send_json(404, {"error": "endpoint not found"})

    def do_POST(self) -> None:
        if not self._check_auth():
            self._send_json(401, {"error": "unauthorized: missing or invalid internal auth token"})
            return

        try:
            content_length = int(self.headers.get("Content-Length", "0") or "0")
        except ValueError:
            self._send_json(400, {"error": "invalid Content-Length header"})
            return
        if content_length < 0:
            self._send_json(400, {"error": "invalid Content-Length header"})
            return
        if content_length > 10 * 1024 * 1024:
            self._send_json(413, {"error": "payload exceeds 10MB limit"})
            return

        try:
            body = self.rfile.read(content_length) if content_length > 0 else b""
            data = json.loads(body.decode("utf-8")) if body.strip() else {}
        except Exception as e:
            self._send_json(400, {"error": f"invalid JSON payload: {str(e)}"})
            return

        if self.path == "/classify":
            self.handle_classify(data)
        elif self.path == "/chat":
            self.handle_chat(data)
        elif self.path == "/translate":
            self.handle_translate(data)
        elif self.path == "/shutdown":
            self.close_connection = True
            self._send_json(200, {"status": "shutting down"})
            def do_shutdown():
                time.sleep(0.05)
                os._exit(0)
            threading.Thread(target=do_shutdown, daemon=True).start()
        else:
            self._send_json(404, {"error": "endpoint not found"})

    def handle_classify(self, data: Dict[str, Any]) -> None:
        message = data.get("message", "")
        lang = data.get("language", "")
        history = data.get("history", [])

        res = self.validator.evaluate(message, lang, history)
        self._send_json(200, res)

    def handle_translate(self, data: Dict[str, Any]) -> None:
        text = data.get("text", "").strip()
        if not text:
            self._send_json(400, {"error": "text is required"})
            return

        source_lang = detect_language(text, data.get("from_lang", ""))
        sys_inst = (
            "You are HUNTIQ's professional multilingual translation engine for the Ethiopian commercial marketplace. "
            "Translate the provided commercial listing title or description into English (en), Amharic (am), "
            "Afaan Oromo (or), and Tigrinya (ti). Output ONLY valid parseable JSON with keys 'en', 'am', 'or', and 'ti'. "
            "Keep technical specifications, brand names, numbers, and models accurately preserved."
        )
        prompt = f"Listing text to translate:\n\"{text}\"\n\nJSON output:"
        reply_text, tokens, err = self.model_client.generate(sys_inst, [], prompt, max_tokens=1024)

        if err or not reply_text:
            self._send_json(200, {
                "source_language": source_lang,
                "translations": {
                    "en": text,
                    "am": text,
                    "or": text,
                    "ti": text,
                },
                "fallback": True,
            })
            return

        try:
            clean_reply = reply_text.strip()
            if clean_reply.startswith("```"):
                clean_reply = re.sub(r"^```(?:json)?\n?", "", clean_reply)
                clean_reply = re.sub(r"\n?```$", "", clean_reply).strip()
            parsed = json.loads(clean_reply)
            self._send_json(200, {
                "source_language": source_lang,
                "translations": {
                    "en": parsed.get("en", text),
                    "am": parsed.get("am", text),
                    "or": parsed.get("or", text),
                    "ti": parsed.get("ti", text),
                },
                "fallback": False,
            })
        except Exception:
            self._send_json(200, {
                "source_language": source_lang,
                "translations": {
                    "en": text,
                    "am": text,
                    "or": text,
                    "ti": text,
                },
                "fallback": True,
            })

    def handle_chat(self, data: Dict[str, Any]) -> None:
        message = data.get("message", "")
        lang = data.get("language", "")
        history = data.get("history", [])
        listings = data.get("listings", [])
        trend_summary = data.get("trend_summary", "")
        streaming = bool(data.get("stream"))

        t0 = time.time()
        # The Go service already classified this message before searching listings.
        # Reuse that result rather than paying for a duplicate classification pass.
        evaluation = data.get("evaluation")
        if not isinstance(evaluation, dict):
            evaluation = self.validator.evaluate(message, lang, history)

        # Merge server-passed filters if present
        if data.get("listing_type"):
            evaluation["listing_type"] = data["listing_type"]
        if data.get("condition"):
            evaluation["condition"] = data["condition"]
        if data.get("browse_all") is not None:
            evaluation["browse_all"] = data["browse_all"]

        if not evaluation.get("is_allowed", False):
            latency_ms = int((time.time() - t0) * 1000)
            self._send_json(200, {
                "reply": evaluation.get("instant_reply", ""),
                "language": evaluation.get("language", "en"),
                "intent": evaluation.get("intent", "OUT_OF_DOMAIN"),
                "path": evaluation.get("path", "PATH_BLOCKED"),
                "is_out_of_domain": True,
                "fallback_used": False,
                "tokens_used": 0,
                "latency_ms": latency_ms,
                "suggested_queries": evaluation.get("suggested_queries", []),
            })
            return

        # 2. Offline fallback for social interactions when no provider is configured.
        if not self.model_client.api_key and evaluation.get("instant_reply") and evaluation.get("intent") in (
            "GREETING", "COMPLIMENT", "APPRECIATION", "ACKNOWLEDGEMENT", "GOODBYE", "CAPABILITY_QUESTION", "SMALLTALK", "USER_FRUSTRATION"
        ):
            latency_ms = int((time.time() - t0) * 1000)
            self._send_json(200, {
                "reply": evaluation["instant_reply"],
                "language": evaluation.get("language", "en"),
                "intent": evaluation.get("intent"),
                "path": "PATH_ADVISORY",
                "is_out_of_domain": False,
                "fallback_used": True,
                "tokens_used": 0,
                "latency_ms": latency_ms,
                "suggested_queries": evaluation.get("suggested_queries", []),
            })
            return

        # 3. Construct Augmented Prompt with Real Database Context (Authoritative Source)
        resolved_lang = evaluation.get("language", "en")
        path = evaluation.get("path", "PATH_SEARCH")
        system_instruction = build_system_instruction(resolved_lang, path, trend_summary)

        augmented_prompt = message
        if listings:
            augmented_prompt += f"\n\n[AUTHORIZED DATABASE CONTEXT: Found {len(listings)} matching verified listings on HUNTIQ:\n"
            for c in listings[:6]:
                cid = c.get("id")
                title = c.get("title", "")
                price = c.get("price", 0)
                curr = c.get("currency", "ETB")
                cat = c.get("category_name", "")
                loc = c.get("location_name", "")
                cond = c.get("condition", "")
                ltype = c.get("listing_type", "")
                augmented_prompt += f"- #{cid}: {title} | Price: {price:.2f} {curr} | Type: {ltype} | Condition: {cond} | Category: {cat} | Location: {loc}\n"
            augmented_prompt += "Concisely explain these listings to the user and offer helpful marketplace recommendations.]"
        elif path == "PATH_SEARCH" or (evaluation.get("search_term") and not listings):
            criteria = []
            if evaluation.get("search_term"):
                criteria.append(f"item: '{evaluation.get('search_term')}'")
            if evaluation.get("listing_type"):
                criteria.append(f"listing type: '{evaluation.get('listing_type')}'")
            if evaluation.get("condition"):
                criteria.append(f"condition: '{evaluation.get('condition')}'")
            if evaluation.get("min_price") is not None or evaluation.get("max_price") is not None:
                p_desc = []
                if evaluation.get("min_price") is not None:
                    p_desc.append(f"min {evaluation.get('min_price'):.0f} ETB")
                if evaluation.get("max_price") is not None:
                    p_desc.append(f"max {evaluation.get('max_price'):.0f} ETB")
                criteria.append(f"price: {', '.join(p_desc)}")
            crit_str = ", ".join(criteria) if criteria else message

            augmented_prompt += (
                f"\n\n[DATABASE CONTEXT: 0 matching listings found in database for {crit_str}.\n"
                "STRICT INSTRUCTIONS:\n"
                "1. State factually and clearly that no listings currently match all of these specified criteria on HUNTIQ.\n"
                "2. DO NOT fabricate or hallucinate specific listings, inventory items, or fake seller names.\n"
                "3. Provide helpful purchasing advice, recommended specifications, or what to look for when shopping for this item.\n"
                "4. If mentioning typical price ranges, explicitly label them as general market estimates, not verified listings.\n"
                "5. Suggest broader search terms or related categories on HUNTIQ.]"
            )

        # 4. Send one request to the configured chat API and forward text as it arrives.
        if streaming:
            self._begin_ndjson()
        on_chunk = (lambda chunk: self._send_stream_event({"type": "token", "token": chunk})) if streaming else None
        reply_text, tokens_used, err = self.model_client.generate(system_instruction, history, augmented_prompt, on_chunk)
        latency_ms = int((time.time() - t0) * 1000)

        if err:
            logger.error("AI provider call error: %s", err)
            if streaming and reply_text:
                # A partial provider stream has already reached the caller; do
                # not append a local fallback as if it were the same answer.
                self._send_stream_event({"type": "error", "error": "AI provider stream ended before completion"})
                return
            search_label = evaluation.get("search_term") or message
            if evaluation.get("instant_reply") and evaluation.get("intent") in (
                "GREETING", "COMPLIMENT", "APPRECIATION", "ACKNOWLEDGEMENT", "GOODBYE", "CAPABILITY_QUESTION", "SMALLTALK", "USER_FRUSTRATION"
            ):
                fallback = evaluation["instant_reply"]
            elif listings:
                if evaluation.get("browse_all"):
                    if resolved_lang == "am":
                        fallback = f"በHUNTIQ ላይ ያሉ ዋና ዋና የገበያ እቃዎች እነሆ፦"
                    elif resolved_lang == "ti":
                        fallback = f"ኣብ HUNTIQ ዘለዉ ቀንዲ ንብረታት እነሆ፦"
                    elif resolved_lang == "or":
                        fallback = f"Meeshaalee gabaa HUNTIQ irratti argaman kunooti:"
                    else:
                        fallback = f"Here are the latest active listings available on HUNTIQ:"
                else:
                    if resolved_lang == "am":
                        fallback = f"በHUNTIQ ዳታቤዝ ውስጥ ለ '{search_label}' የተገኙ {len(listings)} እቃዎች እነሆ፦"
                    elif resolved_lang == "ti":
                        fallback = f"ኣብ HUNTIQ ዳታቤዝ ን '{search_label}' ዝተረኽቡ {len(listings)} ንብረታት እነሆ፦"
                    elif resolved_lang == "or":
                        fallback = f"Gabaa HUNTIQ irratti '{search_label}' kan ilaallatu meeshaalee {len(listings)} argaman kunooti:"
                    else:
                        fallback = f"Here are {len(listings)} verified listings found on HUNTIQ for '{search_label}':"
            else:
                crit_parts = []
                if evaluation.get("condition"):
                    crit_parts.append(evaluation.get("condition"))
                if evaluation.get("listing_type"):
                    crit_parts.append(evaluation.get("listing_type"))
                if search_label:
                    crit_parts.append(search_label)
                if evaluation.get("max_price") is not None:
                    crit_parts.append(f"< {evaluation.get('max_price'):.0f} ETB")
                crit_label = " ".join(crit_parts) if crit_parts else search_label

                if resolved_lang == "am":
                    fallback = f"በአሁኑ ሰዓት በHUNTIQ ዳታቤዝ ውስጥ ለ '{crit_label}' የቀረበ እቃ አልተገኘም። እባክዎ እንደ ኤሌክትሮኒክስ፣ መኪኖች ወይም ቤቶች ያሉ ዋና ዋና ክፍሎችን ይጎብኙ።"
                elif resolved_lang == "ti":
                    fallback = f"ኣብዚ እዋን'ዚ ኣብ HUNTIQ ዳታቤዝ ን '{crit_label}' ዝተረኽበ ንብረት የለን። በጃኹም ከም ኤሌክትሮኒክስ፣ መካይን ወይ ኣባይቲ ዝኣመሰሉ ዋናታት ክፍሊታት ርኣዩ።"
                elif resolved_lang == "or":
                    fallback = f"Yeroo ammaa gabaa HUNTIQ irratti '{crit_label}' kan ilaallatu meeshaan argame hin jiru. Maaloo kutaa elektirooniksii, konkolaattota ykn manneen ilaalaa."
                else:
                    fallback = f"We currently do not have active listings matching '{crit_label}' on HUNTIQ. You can browse our Electronics, Vehicles, and Properties categories or check back soon."

            result = {
                "reply": fallback,
                "language": resolved_lang,
                "intent": evaluation.get("intent", "MARKETPLACE_SEARCH"),
                "path": path,
                "is_out_of_domain": False,
                "fallback_used": True,
                "tokens_used": 0,
                "latency_ms": latency_ms,
                "suggested_queries": evaluation.get("suggested_queries", []),
            }
            self._send_chat_result(streaming, result)
            return

        self._send_chat_result(streaming, {
            "reply": reply_text,
            "language": resolved_lang,
            "intent": evaluation.get("intent", "MARKETPLACE_SEARCH"),
            "path": path,
            "is_out_of_domain": False,
            "fallback_used": False,
            "tokens_used": tokens_used,
            "latency_ms": latency_ms,
            "suggested_queries": evaluation.get("suggested_queries", []),
        })

    def _send_chat_result(self, streaming: bool, result: Dict[str, Any]) -> None:
        if streaming:
            self._send_stream_event({"type": "done", "response": result})
        else:
            self._send_json(200, result)


# ══════════════════════════════════════════════════════════════════════════════
# 8. SERVER INITIALIZATION & MAIN ENTRY
# ══════════════════════════════════════════════════════════════════════════════

class ThreadedHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True


def run_server(
    port: int,
    auth_token: str,
    policy_path: str,
    provider_configs: List[Dict[str, Any]],
    provider_mode: str,
    provider_order: str,
) -> None:
    policy_engine = PolicyEngine(policy_path)
    validator = DomainValidator(policy_engine)
    model_client = ChatModelClient(provider_configs, provider_mode, provider_order)
    model_client.refresh_models()

    AIRequestHandler.auth_token = auth_token
    AIRequestHandler.policy_engine = policy_engine
    AIRequestHandler.validator = validator
    AIRequestHandler.model_client = model_client

    server = ThreadedHTTPServer(("127.0.0.1", port), AIRequestHandler)
    actual_port = server.server_address[1]
    logger.info("HUNTIQ AI Engine listening on http://127.0.0.1:%d", actual_port)
    print(f"HUNTIQ_AI_PORT={actual_port}", flush=True)

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        logger.info("Keyboard interrupt received. Shutting down...")
    finally:
        server.server_close()
        logger.info("HUNTIQ AI Engine stopped cleanly.")


def build_provider_configs(args: argparse.Namespace) -> List[Dict[str, Any]]:
    def provider_config(
        provider_id: str,
        name: str,
        base_url: str,
        default_model: str,
        env_prefix: str,
        api_key_header: str = "Authorization",
        api_key_prefix: str = "Bearer ",
        token_limit_field: str = "max_tokens",
        temperature: Optional[float] = 0.2,
    ) -> Dict[str, Any]:
        return {
            "id": provider_id,
            "name": name,
            "api_key": os.environ.get(f"{env_prefix}_API_KEY", "").strip(),
            "base_url": os.environ.get(f"{env_prefix}_BASE_URL", base_url).strip(),
            "model": os.environ.get(f"{env_prefix}_MODEL", default_model).strip(),
            "models": os.environ.get(f"{env_prefix}_MODELS", ""),
            "api_key_header": os.environ.get(f"{env_prefix}_API_KEY_HEADER", api_key_header).strip(),
            "api_key_prefix": os.environ.get(f"{env_prefix}_API_KEY_PREFIX", api_key_prefix),
            "token_limit_field": token_limit_field,
            "temperature": temperature,
        }

    custom_base_url = args.ai_base_url or os.environ.get("AI_CUSTOM_BASE_URL", os.environ.get("AI_BASE_URL", ""))
    custom_model = args.ai_model or os.environ.get("AI_CUSTOM_MODEL", os.environ.get("AI_MODEL", ""))
    custom_key = os.environ.get("AI_CUSTOM_API_KEY", "").strip() or os.environ.get("AI_API_KEY", "").strip()
    gemini_key = os.environ.get("AI_GEMINI_API_KEY", "").strip() or os.environ.get("GEMINI_API_KEY", "").strip()
    gemini_model = os.environ.get("AI_GEMINI_MODEL", os.environ.get("GEMINI_MODEL", "gemini-2.0-flash"))
    custom_prefix = os.environ.get("AI_CUSTOM_API_KEY_PREFIX", os.environ.get("AI_API_KEY_PREFIX", "Bearer "))
    if custom_prefix and not custom_prefix.endswith(" "):
        custom_prefix += " "

    configs: List[Dict[str, Any]] = [
        provider_config(
            "openai",
            "OpenAI",
            "https://api.openai.com/v1",
            "gpt-4o-mini",
            "AI_OPENAI",
            token_limit_field="max_completion_tokens",
            temperature=None,
        ),
        provider_config("gemini", "Gemini", "https://generativelanguage.googleapis.com/v1beta/openai", gemini_model, "AI_GEMINI"),
        provider_config("deepseek", "DeepSeek", "https://api.deepseek.com", "deepseek-chat", "AI_DEEPSEEK"),
        provider_config("openrouter", "OpenRouter", "https://openrouter.ai/api/v1", "openai/gpt-4o-mini", "AI_OPENROUTER"),
        {
            "id": "custom",
            "name": os.environ.get("AI_CUSTOM_NAME", "Custom AI").strip() or "Custom AI",
            "api_key": custom_key,
            "base_url": custom_base_url.strip(),
            "model": custom_model.strip(),
            "models": os.environ.get("AI_CUSTOM_MODELS", os.environ.get("AI_MODELS", "")),
            "api_key_header": os.environ.get("AI_CUSTOM_API_KEY_HEADER", os.environ.get("AI_API_KEY_HEADER", "Authorization")).strip(),
            "api_key_prefix": custom_prefix,
        },
    ]
    return configs


def main():
    parser = argparse.ArgumentParser(description="HUNTIQ AI Standalone Engine")
    parser.add_argument("--port", type=int, default=0, help="Loopback port to bind (default 0 for random free port)")
    parser.add_argument("--auth-token", type=str, default="", help="Internal authorization token")
    parser.add_argument(
        "--policy",
        type=str,
        default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "policy.json"),
        help="Path to policy.json (defaults to the file beside this script)",
    )
    parser.add_argument("--ai-base-url", type=str, default="", help="Custom provider API base URL")
    parser.add_argument("--ai-model", type=str, default="", help="Custom provider model name")
    args = parser.parse_args()
    provider_configs = build_provider_configs(args)
    run_server(
        args.port,
        args.auth_token,
        args.policy,
        provider_configs,
        os.environ.get("AI_PROVIDER", "auto"),
        os.environ.get("AI_PROVIDER_ORDER", "openai,gemini,deepseek,openrouter,custom"),
    )


if __name__ == "__main__":
    main()
