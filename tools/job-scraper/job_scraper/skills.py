import re
from collections import Counter

VOCABULARY = [
    "python",
    "java",
    "javascript",
    "typescript",
    "golang",
    "php",
    "kotlin",
    "swift",
    "dart",
    "c#",
    "c++",
    "sql",
    "nosql",
    "react",
    "react native",
    "next.js",
    "vue",
    "angular",
    "node.js",
    "express",
    "laravel",
    "django",
    "flask",
    "fastapi",
    "spring boot",
    "flutter",
    "android",
    "ios",
    "html",
    "css",
    "tailwind",
    "rest api",
    "graphql",
    "microservices",
    "docker",
    "kubernetes",
    "aws",
    "gcp",
    "azure",
    "ci/cd",
    "git",
    "linux",
    "terraform",
    "mysql",
    "postgresql",
    "mongodb",
    "redis",
    "firebase",
    "figma",
    "ui design",
    "ux research",
    "wireframe",
    "prototype",
    "user research",
    "design system",
    "machine learning",
    "deep learning",
    "nlp",
    "pandas",
    "tensorflow",
    "pytorch",
    "power bi",
    "tableau",
    "excel",
    "data visualization",
    "etl",
    "statistics",
    "selenium",
    "cypress",
    "playwright",
    "jest",
    "test automation",
    "unit test",
    "manual testing",
    "api testing",
    "agile",
    "scrum",
    "jira",
    "code review",
    "debugging",
    "problem solving",
    "communication",
    "teamwork",
    "leadership",
    "cybersecurity",
    "penetration testing",
    "networking",
    "business analysis",
    "product management",
    "roadmap",
    "stakeholder",
]

GENERAL_VOCABULARY = [
    "excel",
    "communication",
    "teamwork",
    "leadership",
    "problem solving",
    "stakeholder",
    "agile",
]

INDUSTRY_VOCABULARY = GENERAL_VOCABULARY + [
    "accounting",
    "bookkeeping",
    "tax",
    "audit",
    "financial reporting",
    "budgeting",
    "accounts payable",
    "accounts receivable",
    "financial analysis",
    "negotiation",
    "sales",
    "customer service",
    "customer satisfaction",
    "crm",
    "lead generation",
    "social media",
    "seo",
    "content marketing",
    "copywriting",
    "digital marketing",
    "brand",
    "campaign",
    "market research",
    "recruitment",
    "payroll",
    "employee relations",
    "training",
    "onboarding",
    "lesson plan",
    "curriculum",
    "classroom management",
    "patient care",
    "nursing",
    "clinical",
    "first aid",
    "housekeeping",
    "front office",
    "food safety",
    "inventory",
    "supply chain",
    "procurement",
    "logistics",
    "quality control",
    "production planning",
    "safety",
    "maintenance",
    "reporting",
    "administration",
    "scheduling",
    "microsoft office",
    "presentation",
    "time management",
    "attention to detail",
    "english",
]


def _compile(terms: list[str]) -> dict[str, re.Pattern]:
    return {term: re.compile(rf"(?<![\w.+#]){re.escape(term)}(?![\w+#])", re.IGNORECASE) for term in terms}


_PATTERNS = _compile(VOCABULARY)
_INDUSTRY_PATTERNS = _compile(INDUSTRY_VOCABULARY)


def extract_skills(text: str, industry: bool = False) -> Counter:
    found: Counter = Counter()
    for term, pattern in (_INDUSTRY_PATTERNS if industry else _PATTERNS).items():
        if pattern.search(text):
            found[term] = 1
    return found


def top_skills(per_posting: list[Counter], limit: int = 12, minimum_share: float = 0.15) -> list[dict]:
    total = len(per_posting)
    if total == 0:
        return []
    merged: Counter = Counter()
    for counts in per_posting:
        merged.update(counts)
    ranked = [(term, count) for term, count in merged.most_common() if count / total >= minimum_share]
    return [{"skill": term, "share": round(count / total, 2)} for term, count in ranked[:limit]]
