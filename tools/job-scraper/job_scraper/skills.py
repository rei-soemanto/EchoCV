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

_PATTERNS = {
    term: re.compile(rf"(?<![\w.+#]){re.escape(term)}(?![\w+#])", re.IGNORECASE) for term in VOCABULARY
}


def extract_skills(text: str) -> Counter:
    found: Counter = Counter()
    for term, pattern in _PATTERNS.items():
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
