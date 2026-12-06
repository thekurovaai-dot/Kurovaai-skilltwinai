#!/usr/bin/env python3
"""
Generates supabase/migrations/20261206000300_reference_data.sql.

Reference data shipped with SkillTwin AI:
  * ISO 3166-1 countries (from the `pycountry` package)
  * a skills catalog with matching aliases
  * an occupation catalog with the skills each role relies on
  * the default Free subscription plan and its AI usage limits

Required skill levels use SkillTwin's 1-5 scale (1 aware, 2 beginner,
3 working, 4 advanced, 5 expert) and describe what an employable
early-career practitioner is expected to bring. They are editorial
judgments, not market statistics. Salary and demand tables are left empty
on purpose: load them only from a cited source.

Usage:  pip install pycountry && python3 scripts/generate_reference_data.py
"""
from __future__ import annotations

import json
import pathlib

import pycountry

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "supabase" / "migrations" / "20261206000300_reference_data.sql"

# slug, name, category, aliases
SKILLS: list[tuple[str, str, str, list[str]]] = [
    # technical
    ("javascript", "JavaScript", "technical", ["js", "ecmascript", "es6"]),
    ("typescript", "TypeScript", "technical", ["ts"]),
    ("python", "Python", "technical", ["python3", "py"]),
    ("java", "Java", "technical", ["spring", "spring boot"]),
    ("sql", "SQL", "technical", ["postgresql", "postgres", "mysql", "sql server", "t-sql", "pl/sql"]),
    ("react", "React", "technical", ["react.js", "reactjs", "next.js", "nextjs"]),
    ("node-js", "Node.js", "technical", ["node", "nodejs", "express", "express.js"]),
    ("html-css", "HTML & CSS", "technical", ["html", "css", "html/css", "tailwind", "sass"]),
    ("git", "Git", "technical", ["github", "gitlab", "version control"]),
    ("data-structures-algorithms", "Data structures & algorithms", "technical", ["dsa", "algorithms", "data structures"]),
    ("system-design", "System design", "technical", ["software architecture", "distributed systems"]),
    ("api-design", "API design", "technical", ["rest", "rest apis", "restful apis", "graphql", "apis"]),
    ("testing", "Software testing", "technical", ["unit testing", "qa", "quality assurance", "tdd"]),
    ("test-automation", "Test automation", "technical", ["selenium", "playwright", "cypress", "automated testing"]),
    ("cloud-platforms", "Cloud platforms", "technical", ["aws", "azure", "gcp", "google cloud", "cloud computing"]),
    ("containers", "Containers & orchestration", "technical", ["docker", "kubernetes", "k8s"]),
    ("linux", "Linux", "technical", ["unix", "bash", "shell scripting"]),
    ("ci-cd", "CI/CD", "technical", ["continuous integration", "github actions", "jenkins"]),
    ("infrastructure-as-code", "Infrastructure as code", "technical", ["terraform", "iac", "pulumi", "cloudformation"]),
    ("networking", "Computer networking", "technical", ["networking", "tcp/ip", "dns"]),
    ("mobile-development", "Mobile app development", "technical", ["android", "ios", "flutter", "react native"]),
    ("kotlin", "Kotlin", "technical", []),
    ("swift", "Swift", "technical", ["swiftui"]),
    ("security-fundamentals", "Security fundamentals", "technical", ["cybersecurity", "information security", "infosec"]),
    ("threat-detection", "Threat detection & monitoring", "technical", ["siem", "soc", "threat hunting"]),
    ("incident-response", "Incident response", "technical", ["digital forensics", "dfir"]),
    # data
    ("statistics", "Statistics", "data", ["statistical analysis", "probability"]),
    ("data-analysis", "Data analysis", "data", ["data analytics", "analytics", "pandas"]),
    ("data-visualization", "Data visualization", "data", ["tableau", "power bi", "powerbi", "looker", "dashboards"]),
    ("spreadsheets", "Spreadsheets", "data", ["excel", "microsoft excel", "google sheets"]),
    ("data-modeling", "Data modeling", "data", ["dimensional modeling", "database design"]),
    ("data-pipelines", "Data pipelines (ETL/ELT)", "data", ["etl", "elt", "airflow", "dbt"]),
    ("big-data", "Big data processing", "data", ["spark", "apache spark", "hadoop", "pyspark"]),
    ("data-warehousing", "Data warehousing", "data", ["snowflake", "bigquery", "redshift", "databricks"]),
    # ai
    ("machine-learning", "Machine learning", "ai", ["ml", "scikit-learn", "sklearn"]),
    ("deep-learning", "Deep learning", "ai", ["pytorch", "tensorflow", "neural networks", "keras"]),
    ("nlp", "Natural language processing", "ai", ["natural language processing", "text mining"]),
    ("llm-applications", "LLM application development", "ai", ["llms", "llm", "generative ai", "genai", "prompt engineering", "rag", "ai agents"]),
    ("mlops", "MLOps", "ai", ["model deployment", "mlflow"]),
    ("computer-vision", "Computer vision", "ai", ["opencv", "image recognition"]),
    # design
    ("ui-design", "UI design", "design", ["visual design", "interface design"]),
    ("ux-research", "UX research", "design", ["user research", "usability testing"]),
    ("figma", "Figma", "design", ["sketch", "adobe xd"]),
    ("interaction-design", "Interaction design", "design", ["ixd", "user flows", "wireframing"]),
    ("prototyping", "Prototyping", "design", []),
    ("design-systems", "Design systems", "design", ["component libraries"]),
    # product
    ("product-strategy", "Product strategy", "product", ["product vision", "product management"]),
    ("roadmapping", "Roadmapping & prioritization", "product", ["prioritization", "product roadmap"]),
    ("agile", "Agile delivery", "product", ["scrum", "kanban", "agile methodologies"]),
    ("product-analytics", "Product analytics & experimentation", "product", ["a/b testing", "experimentation", "mixpanel", "amplitude"]),
    ("requirements-gathering", "Requirements & user stories", "product", ["requirements", "user stories", "requirements analysis"]),
    # business
    ("business-analysis", "Business analysis", "business", ["business analytics"]),
    ("process-modeling", "Process modeling", "business", ["bpmn", "process mapping"]),
    ("stakeholder-management", "Stakeholder management", "business", ["stakeholder communication"]),
    ("project-management", "Project management", "business", ["pmp", "prince2", "project planning"]),
    ("risk-compliance", "Risk & compliance", "business", ["grc", "iso 27001", "compliance", "risk management"]),
    ("financial-analysis", "Financial analysis", "business", ["financial modeling", "fp&a"]),
    ("digital-marketing", "Digital marketing", "business", ["performance marketing", "paid ads", "google ads", "sem"]),
    ("seo", "SEO", "business", ["search engine optimization"]),
    ("content-strategy", "Content strategy", "business", ["content marketing", "copywriting"]),
    ("marketing-analytics", "Marketing analytics", "business", ["google analytics", "ga4", "attribution"]),
    ("social-media-marketing", "Social media marketing", "business", ["social media", "community management"]),
    # communication & leadership
    ("communication", "Communication", "communication", ["written communication", "presentation skills", "public speaking"]),
    ("technical-writing", "Technical writing", "communication", ["documentation"]),
    ("leadership", "Leadership", "leadership", ["team leadership", "people management"]),
    ("problem-solving", "Problem solving", "leadership", ["critical thinking", "analytical thinking"]),
]

# slug, title, category, summary, typical entry education, [(skill_slug, importance, level)]
C, S = "core", "supporting"
OCCUPATIONS = [
    ("frontend-developer", "Frontend Developer", "engineering",
     "Builds the parts of web products people see and use: interfaces, interactions and client-side logic, with attention to accessibility and performance.",
     "Degree in computer science or equivalent portfolio of shipped projects",
     [("javascript", C, 4), ("typescript", C, 3), ("react", C, 4), ("html-css", C, 4), ("git", C, 3),
      ("testing", S, 3), ("api-design", S, 2), ("ui-design", S, 2), ("communication", S, 3)]),
    ("backend-developer", "Backend Developer", "engineering",
     "Designs and runs the server-side systems behind products: APIs, databases, business logic and integrations.",
     "Degree in computer science or equivalent practical experience",
     [("sql", C, 4), ("api-design", C, 4), ("data-structures-algorithms", C, 3), ("git", C, 3),
      ("python", S, 3), ("java", S, 3), ("node-js", S, 3), ("system-design", S, 3), ("containers", S, 2),
      ("testing", S, 3), ("cloud-platforms", S, 2)]),
    ("full-stack-developer", "Full-Stack Developer", "engineering",
     "Works across the whole web stack, from database and API to the interface, and ships complete features end to end.",
     "Degree in computer science, bootcamp, or equivalent portfolio",
     [("javascript", C, 4), ("typescript", C, 3), ("react", C, 3), ("node-js", C, 3), ("sql", C, 3),
      ("api-design", C, 3), ("git", C, 3), ("html-css", S, 3), ("testing", S, 3), ("cloud-platforms", S, 2),
      ("containers", S, 2)]),
    ("mobile-developer", "Mobile App Developer", "engineering",
     "Builds native or cross-platform apps for iOS and Android, from interface to device integration and store release.",
     "Degree in computer science or equivalent portfolio of published apps",
     [("mobile-development", C, 4), ("api-design", C, 3), ("git", C, 3), ("kotlin", S, 3), ("swift", S, 3),
      ("ui-design", S, 2), ("testing", S, 3), ("data-structures-algorithms", S, 3)]),
    ("qa-automation-engineer", "QA Automation Engineer", "engineering",
     "Protects product quality by designing test strategies and automating checks across interfaces, APIs and releases.",
     "Degree in a technical field or equivalent testing experience",
     [("testing", C, 4), ("test-automation", C, 4), ("git", C, 3), ("python", S, 3), ("javascript", S, 3),
      ("api-design", S, 3), ("ci-cd", S, 3), ("sql", S, 2), ("communication", S, 3)]),
    ("data-analyst", "Data Analyst", "data-ai",
     "Turns raw data into answers: cleans and queries datasets, finds patterns and explains them clearly to decision-makers.",
     "Degree in a quantitative field, business, or equivalent analytics portfolio",
     [("sql", C, 4), ("spreadsheets", C, 4), ("data-analysis", C, 4), ("data-visualization", C, 4),
      ("statistics", C, 3), ("communication", C, 4), ("python", S, 3), ("business-analysis", S, 3)]),
    ("data-scientist", "Data Scientist", "data-ai",
     "Uses statistics and machine learning to model problems, run experiments and build predictive systems from data.",
     "Degree in statistics, computer science, or another quantitative field",
     [("python", C, 4), ("statistics", C, 4), ("machine-learning", C, 4), ("sql", C, 3), ("data-analysis", C, 4),
      ("data-visualization", S, 3), ("deep-learning", S, 2), ("product-analytics", S, 2), ("communication", S, 3)]),
    ("machine-learning-engineer", "Machine Learning Engineer", "data-ai",
     "Takes models from notebook to production: training pipelines, deployment, monitoring and performance at scale.",
     "Degree in computer science or a related field",
     [("python", C, 4), ("machine-learning", C, 4), ("deep-learning", C, 3), ("mlops", C, 3),
      ("data-structures-algorithms", C, 3), ("cloud-platforms", S, 3), ("containers", S, 3), ("sql", S, 3),
      ("system-design", S, 3)]),
    ("ai-engineer", "AI Engineer", "data-ai",
     "Builds products on top of large language models: retrieval, tool use, agents, evaluation and safe deployment.",
     "Degree in computer science or equivalent engineering experience",
     [("python", C, 4), ("llm-applications", C, 4), ("api-design", C, 3), ("machine-learning", S, 3),
      ("typescript", S, 3), ("nlp", S, 2), ("system-design", S, 3), ("testing", S, 3), ("cloud-platforms", S, 2)]),
    ("data-engineer", "Data Engineer", "data-ai",
     "Builds the pipelines and warehouses that move, clean and store data reliably so analysts and models can use it.",
     "Degree in computer science, engineering, or equivalent experience",
     [("sql", C, 4), ("python", C, 4), ("data-pipelines", C, 4), ("data-modeling", C, 4), ("data-warehousing", C, 3),
      ("big-data", S, 3), ("cloud-platforms", S, 3), ("containers", S, 2), ("git", S, 3)]),
    ("devops-engineer", "DevOps / Cloud Engineer", "infrastructure",
     "Automates how software is built, shipped and run: cloud infrastructure, deployment pipelines, observability and reliability.",
     "Degree in computer science or equivalent systems experience",
     [("linux", C, 4), ("cloud-platforms", C, 4), ("containers", C, 4), ("ci-cd", C, 4), ("infrastructure-as-code", C, 3),
      ("git", C, 3), ("networking", S, 3), ("python", S, 3), ("security-fundamentals", S, 3)]),
    ("cybersecurity-analyst", "Cybersecurity Analyst", "security",
     "Protects systems and data by monitoring for threats, investigating incidents and hardening defences.",
     "Degree in IT or security, often with industry certifications",
     [("security-fundamentals", C, 4), ("networking", C, 4), ("threat-detection", C, 3), ("incident-response", C, 3),
      ("linux", S, 3), ("risk-compliance", S, 3), ("python", S, 2), ("communication", S, 3)]),
    ("product-manager", "Product Manager", "product",
     "Decides what a product team builds and why: understands users, sets priorities, aligns stakeholders and measures outcomes.",
     "Any degree; experience in engineering, design, analytics or business helps",
     [("product-strategy", C, 4), ("roadmapping", C, 4), ("stakeholder-management", C, 4), ("requirements-gathering", C, 4),
      ("product-analytics", C, 3), ("communication", C, 4), ("agile", S, 3), ("ux-research", S, 2), ("sql", S, 2)]),
    ("ux-ui-designer", "UX/UI Designer", "design",
     "Researches how people use products and designs interfaces that are clear, usable and consistent.",
     "Degree in design or HCI, or an equivalent portfolio",
     [("ui-design", C, 4), ("ux-research", C, 3), ("figma", C, 4), ("interaction-design", C, 3), ("prototyping", C, 3),
      ("design-systems", S, 3), ("communication", S, 3), ("html-css", S, 2)]),
    ("business-analyst", "Business Analyst", "business",
     "Bridges business and technology teams: maps processes, captures requirements and recommends improvements backed by data.",
     "Degree in business, IT, or a related field",
     [("business-analysis", C, 4), ("requirements-gathering", C, 4), ("process-modeling", C, 3), ("spreadsheets", C, 4),
      ("stakeholder-management", C, 3), ("communication", C, 4), ("sql", S, 3), ("data-visualization", S, 3)]),
    ("project-manager", "Project Manager", "business",
     "Plans and delivers projects on time and on budget by coordinating people, scope, risks and communication.",
     "Any degree; project management certification is common",
     [("project-management", C, 4), ("stakeholder-management", C, 4), ("agile", C, 3), ("communication", C, 4),
      ("leadership", C, 3), ("risk-compliance", S, 2), ("spreadsheets", S, 3), ("problem-solving", S, 3)]),
    ("digital-marketing-specialist", "Digital Marketing Specialist", "marketing",
     "Grows audiences and revenue through search, social, content and paid channels, guided by measurement.",
     "Degree in marketing, communications, or equivalent campaign experience",
     [("digital-marketing", C, 4), ("seo", C, 3), ("content-strategy", C, 3), ("marketing-analytics", C, 3),
      ("communication", C, 4), ("social-media-marketing", S, 3), ("spreadsheets", S, 3), ("product-analytics", S, 2)]),
]

FREE_PLAN_LIMITS = {
    "ai_assessment": {"period": "day", "limit": 5},
    "ai_simulation_insight": {"period": "day", "limit": 20},
    "ai_roadmap": {"period": "day", "limit": 5},
    "ai_assistant_message": {"period": "day", "limit": 60},
    "ai_resume_analysis": {"period": "day", "limit": 5},
}


def q(value: str | None) -> str:
    if value is None:
        return "null"
    return "'" + value.replace("'", "''") + "'"


def arr(values: list[str]) -> str:
    if not values:
        return "'{}'::text[]"
    return "array[" + ", ".join(q(v.lower()) for v in values) + "]::text[]"


def main() -> None:
    skill_slugs = {s[0] for s in SKILLS}
    for occ in OCCUPATIONS:
        for slug, _, level in occ[5]:
            assert slug in skill_slugs, f"unknown skill {slug} in {occ[0]}"
            assert 1 <= level <= 5

    lines: list[str] = [
        "-- =====================================================================",
        "-- Reference data (generated by scripts/generate_reference_data.py)",
        "-- Countries, skills catalog, occupation catalog, default plan.",
        "-- salary_benchmarks and career_demand_metrics are intentionally empty:",
        "-- load them only from a cited source.",
        "-- =====================================================================",
        "",
        "insert into public.countries (code, name) values",
    ]
    countries = sorted(pycountry.countries, key=lambda c: c.name)
    rows = [f"  ({q(c.alpha_2)}, {q(getattr(c, 'common_name', None) or c.name)})" for c in countries]
    lines.append(",\n".join(rows))
    lines.append("on conflict (code) do update set name = excluded.name;")
    lines.append("")

    lines.append("insert into public.skills (slug, name, category, aliases) values")
    rows = [f"  ({q(slug)}, {q(name)}, {q(cat)}, {arr(aliases)})" for slug, name, cat, aliases in SKILLS]
    lines.append(",\n".join(rows))
    lines.append(
        "on conflict (slug) do update set name = excluded.name, category = excluded.category, aliases = excluded.aliases;"
    )
    lines.append("")

    lines.append("insert into public.occupations (slug, title, category, summary, typical_entry_education) values")
    rows = [f"  ({q(o[0])}, {q(o[1])}, {q(o[2])}, {q(o[3])}, {q(o[4])})" for o in OCCUPATIONS]
    lines.append(",\n".join(rows))
    lines.append(
        "on conflict (slug) do update set title = excluded.title, category = excluded.category, "
        "summary = excluded.summary, typical_entry_education = excluded.typical_entry_education;"
    )
    lines.append("")

    lines.append("insert into public.occupation_skills (occupation_id, skill_id, importance, required_level)")
    lines.append("select o.id, s.id, v.importance, v.required_level")
    lines.append("from (values")
    rows = []
    for o in OCCUPATIONS:
        for slug, imp, level in o[5]:
            rows.append(f"  ({q(o[0])}, {q(slug)}, {q(imp)}, {level})")
    lines.append(",\n".join(rows))
    lines.append(") as v(occupation_slug, skill_slug, importance, required_level)")
    lines.append("join public.occupations o on o.slug = v.occupation_slug")
    lines.append("join public.skills s on s.slug = v.skill_slug")
    lines.append(
        "on conflict (occupation_id, skill_id) do update set importance = excluded.importance, required_level = excluded.required_level;"
    )
    lines.append("")

    features = [
        "AI career assessment",
        "Career simulator",
        "Personalized learning roadmaps",
        "AI career assistant",
        "Résumé intelligence",
    ]
    lines.append(
        "insert into public.subscription_plans (id, name, description, price_minor, currency, billing_interval, limits, features, is_default) values"
    )
    lines.append(
        f"  ('free', 'Free', 'All SkillTwin AI features with daily AI usage limits.', 0, 'USD', 'month', "
        f"{q(json.dumps(FREE_PLAN_LIMITS, ensure_ascii=False))}::jsonb, {q(json.dumps(features, ensure_ascii=False))}::jsonb, true)"
    )
    lines.append(
        "on conflict (id) do update set name = excluded.name, description = excluded.description, "
        "limits = excluded.limits, features = excluded.features;"
    )
    lines.append("")

    OUT.write_text("\n".join(lines) + "\n")
    print(f"wrote {OUT.relative_to(ROOT)}: {len(countries)} countries, {len(SKILLS)} skills, {len(OCCUPATIONS)} occupations")


if __name__ == "__main__":
    main()
