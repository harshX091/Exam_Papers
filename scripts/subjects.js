// Shared list of semesters and subjects to ensure consistency across portal, upload form, editor, and generators
const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];

const COMMON_SUBJECTS = [
    "Physics", "Chemistry", "Mathematics", "Zoology",
    "Botany", "Computer_Science", "English_AEC",
    "SEC", "IKS", "VAC"
];

// Subjects that do not have Major/Minor/Multi course types
const GENERAL_SUBJECTS = [
    "English_AEC", "SEC", "IKS", "VAC"
];

// HNGU B.Sc. NEP-2020 curriculum rules per semester (used by upload form and coursetype portal)
const NEP_SEMESTER_RULES = {
    1: {
        portalCourseTypes: ["Major", "Minor", "Multi"],
        uploadCourseTypes: ["Major", "Minor", "Multi"],
        generalSubjects: ["English_AEC", "IKS", "SEC"],
        codes: {
            Major: [{ code: "101", label: "101 — Major (Theory / Practical)" }],
            Minor: [{ code: "102", label: "102 — Minor (Theory / Practical)" }],
            Multi: [
                { code: "103", label: "103 — Multidisciplinary (MDC)" },
                { code: "103A", label: "103A — Multidisciplinary Option A" }
            ],
            English_AEC: [{ code: "104", label: "104 — Ability Enhancement Course (AEC)" }],
            IKS: [{ code: "105", label: "105 — Indian Knowledge System (IKS)" }],
            SEC: [
                { code: "106", label: "106 — Skill Enhancement Course (SEC-1)" },
                { code: "106A", label: "106A — Skill Enhancement Course (SEC-2)" },
                { code: "106B", label: "106B — Skill Enhancement Course (SEC-3)" }
            ]
        },
        hints: {
            Major: "Sem 1 Major uses 101 (4-credit Theory + Practical).",
            Minor: "Sem 1 Minor uses 102.",
            Multi: "Sem 1 Multidisciplinary (MDC) uses 103 (or 103A).",
            English_AEC: "Sem 1 English AEC uses 104.",
            IKS: "Sem 1 IKS uses 105.",
            SEC: "Sem 1 SEC uses 106 (or 106A / 106B depending on college elective)."
        }
    },
    2: {
        portalCourseTypes: ["Major", "Minor", "Multi"],
        uploadCourseTypes: ["Major", "Minor", "Multi"],
        generalSubjects: ["English_AEC", "VAC", "SEC"],
        codes: {
            Major: [{ code: "201", label: "201 — Major (Theory / Practical)" }],
            Minor: [{ code: "202", label: "202 — Minor (Theory / Practical)" }],
            Multi: [
                { code: "203", label: "203 — Multidisciplinary (MDC)" },
                { code: "203A", label: "203A — Multidisciplinary Option A" }
            ],
            English_AEC: [{ code: "204", label: "204 — Ability Enhancement Course (AEC)" }],
            VAC: [{ code: "205", label: "205 — Value Added Course (VAC)" }],
            SEC: [
                { code: "206", label: "206 — Skill Enhancement Course (SEC-1)" },
                { code: "206A", label: "206A — Skill Enhancement Course (SEC-2)" },
                { code: "206B", label: "206B — Skill Enhancement Course (SEC-3)" },
                { code: "206C", label: "206C — Skill Enhancement Course (SEC-4)" }
            ]
        },
        hints: {
            Major: "Sem 2 Major uses 201.",
            Minor: "Sem 2 Minor uses 202.",
            Multi: "Sem 2 Multidisciplinary (MDC) uses 203 (or 203A).",
            English_AEC: "Sem 2 English AEC uses 204.",
            VAC: "Sem 2 Value Added Course (VAC) uses 205.",
            SEC: "Sem 2 SEC uses 206 (or 206A / 206B / 206C)."
        }
    },
    3: {
        portalCourseTypes: ["Major", "Multi"],
        uploadCourseTypes: ["Major", "Multi"],
        generalSubjects: ["English_AEC", "IKS", "SEC"],
        codes: {
            Major: [
                { code: "301", label: "301 — Major-1 (DSC-1)" },
                { code: "301A", label: "301A — Major-2 (DSC-2)" }
            ],
            Multi: [
                { code: "303", label: "303 — Multidisciplinary (MDC)" },
                { code: "303A", label: "303A — Multidisciplinary Option A" }
            ],
            English_AEC: [{ code: "304", label: "304 — Ability Enhancement Course (AEC)" }],
            IKS: [
                { code: "305", label: "305 — Indian Knowledge System (IKS)" },
                { code: "305A", label: "305A — IKS Elective Option A" }
            ],
            SEC: [
                { code: "306", label: "306 — Skill Enhancement Course (SEC-1)" },
                { code: "306A", label: "306A — Skill Enhancement Course (SEC-2)" }
            ]
        },
        hints: {
            Major: "Sem 3 Major has two theory papers: 301 (Major-1) and 301A (Major-2). (Minor is not offered in Sem 3.)",
            Multi: "Sem 3 Multidisciplinary (MDC) uses 303.",
            English_AEC: "Sem 3 English AEC uses 304.",
            IKS: "Sem 3 IKS uses 305 (or 305A).",
            SEC: "Sem 3 SEC uses 306 (or 306A)."
        }
    },
    4: {
        portalCourseTypes: ["Major", "Minor"],
        uploadCourseTypes: ["Major", "Minor"],
        generalSubjects: ["English_AEC", "VAC", "SEC"],
        codes: {
            Major: [
                { code: "401", label: "401 — Major-1 (DSC-1)" },
                { code: "401A", label: "401A — Major-2 (DSC-2)" }
            ],
            Minor: [{ code: "402", label: "402 — Minor (MIDSC)" }],
            English_AEC: [{ code: "404", label: "404 — Ability Enhancement Course (AEC)" }],
            VAC: [{ code: "405", label: "405 — Value Added Course (VAC)" }],
            SEC: [
                { code: "406", label: "406 — Skill Enhancement Course (SEC-1)" },
                { code: "406A", label: "406A — Skill Enhancement Course (SEC-2)" }
            ]
        },
        hints: {
            Major: "Sem 4 Major has two theory papers: 401 (Major-1) and 401A (Major-2). (Multi/MDC ends after Sem 3.)",
            Minor: "Sem 4 Minor uses 402.",
            English_AEC: "Sem 4 English AEC uses 404.",
            VAC: "Sem 4 Value Added Course (VAC) uses 405.",
            SEC: "Sem 4 SEC uses 406 (or 406A)."
        }
    },
    5: {
        portalCourseTypes: ["Major", "Minor"],
        uploadCourseTypes: ["Major", "Minor"],
        generalSubjects: ["SEC"],
        codes: {
            Major: [
                { code: "501", label: "501 — Major-1 (DSC-1)" },
                { code: "501A", label: "501A — Major-2 / IKS (DSC-2)" },
                { code: "501AIKS", label: "501AIKS — Major-2 IKS (Bio / Zoo / Bot / Mic)" },
                { code: "501B", label: "501B — Major Practical / Option B" }
            ],
            Minor: [
                { code: "502", label: "502 — Minor (MIDSC)" },
                { code: "502A", label: "502A — Minor Option A (e.g. Maths)" },
                { code: "502B", label: "502B — Minor Option B (e.g. Maths)" }
            ],
            SEC: [
                { code: "506", label: "506 — Skill Enhancement Course (SEC-1)" },
                { code: "506A", label: "506A — Skill Enhancement Course (SEC-2)" },
                { code: "506B", label: "506B — Skill Enhancement Course (SEC-3)" }
            ]
        },
        hints: {
            Major: "Sem 5 Major has 501 (Major-1) and 501A / 501AIKS (Major-2 / IKS). Sem 5 IKS papers belong under Major.",
            Minor: "Sem 5 Minor uses 502 (or 502A / 502B in Maths). Note: Multi (MDC) is not offered in Sem 5.",
            SEC: "Sem 5 SEC uses 506 (or 506A / 506B)."
        }
    },
    6: {
        portalCourseTypes: ["Major", "Minor"],
        uploadCourseTypes: ["Major", "Minor", "Internship"],
        generalSubjects: ["English_AEC"],
        codes: {
            Major: [
                { code: "601", label: "601 — Major-1 (DSC-1)" },
                { code: "601A", label: "601A — Major-2 (DSC-2)" },
                { code: "601B", label: "601B — Major Practical Group B" }
            ],
            Minor: [
                { code: "602", label: "602 — Minor (MIDSC)" },
                { code: "602A", label: "602A — Minor Option A (e.g. Maths)" },
                { code: "602B", label: "602B — Minor Option B (e.g. Maths)" }
            ],
            Internship: [{ code: "607", label: "607 — Internship (4 Credits)" }],
            English_AEC: [
                { code: "604", label: "604 — Ability Enhancement Course (AEC)" },
                { code: "603", label: "603 — AEC (Chemistry scheme code)" }
            ]
        },
        hints: {
            Major: "Sem 6 Major uses 601 (Major-1) and 601A (Major-2).",
            Minor: "Sem 6 Minor uses 602 (or 602A / 602B in Maths).",
            Internship: "Sem 6 replaces SEC with a 4-credit Internship (code 607).",
            English_AEC: "Sem 6 English AEC uses 604 (Chemistry circular prints 603)."
        }
    },
    7: {
        portalCourseTypes: ["Major", "Minor"],
        uploadCourseTypes: ["Major", "Minor", "OJT", "RP"],
        generalSubjects: [],
        codes: {
            Major: [
                { code: "701", label: "701 — Major-1 (DSC-1)" },
                { code: "701A", label: "701A — Major-2 (DSC-2)" },
                { code: "701B", label: "701B — Major Elective / Non-OJT Option 1" },
                { code: "701C", label: "701C — Major Elective / Non-OJT Option 2" },
                { code: "701D", label: "701D — Major Elective / Non-OJT Option 3" }
            ],
            Minor: [
                { code: "702", label: "702 — Minor (MIDSC)" },
                { code: "703", label: "703 — Minor Option (e.g. Biotech)" }
            ],
            OJT: [
                { code: "OJT7", label: "OJT7 — On-the-Job Training (Sem 7)" },
                { code: "708A", label: "708A — OJT / Project Code 708A" },
                { code: "708", label: "708 — OJT / Project Code 708" }
            ],
            RP: [
                { code: "RP7", label: "RP7 — Research Project (Sem 7)" },
                { code: "708B", label: "708B — Research Project Code 708B" },
                { code: "708", label: "708 — Research Project Code 708" }
            ]
        },
        hints: {
            Major: "Sem 7 Major uses 701 & 701A (compulsory), plus 701B/701C/701D for non-OJT/RP theory electives.",
            Minor: "Sem 7 Minor uses 702 (or 703 in Biotech).",
            OJT: "Sem 7 On-the-Job Training uses OJT7, 708A, or 708 depending on subject.",
            RP: "Sem 7 Research Project (Honours with Research) uses RP7, 708B, or 708."
        }
    },
    8: {
        portalCourseTypes: ["Major", "Minor"],
        uploadCourseTypes: ["Major", "Minor", "OJT", "RP"],
        generalSubjects: [],
        codes: {
            Major: [
                { code: "801", label: "801 — Major-1 (DSC-1)" },
                { code: "801A", label: "801A — Major-2 (DSC-2)" },
                { code: "801B", label: "801B — Major Elective / Non-OJT Option 1" },
                { code: "801C", label: "801C — Major Elective / Non-OJT Option 2" },
                { code: "801D", label: "801D — Major Elective / Non-OJT Option 3" },
                { code: "801E", label: "801E — Major Elective (e.g. CS)" }
            ],
            Minor: [
                { code: "802", label: "802 — Minor (MIDSC)" },
                { code: "803", label: "803 — Minor Option (e.g. Biotech)" }
            ],
            OJT: [
                { code: "OJT8", label: "OJT8 — On-the-Job Training (Sem 8)" },
                { code: "808A", label: "808A — OJT / Project Code 808A" },
                { code: "808", label: "808 — OJT / Project Code 808" }
            ],
            RP: [
                { code: "RP8", label: "RP8 — Research Project (Sem 8)" },
                { code: "808B", label: "808B — Research Project Code 808B" },
                { code: "808", label: "808 — Research Project Code 808" }
            ]
        },
        hints: {
            Major: "Sem 8 Major uses 801 & 801A (compulsory), plus 801B–801E electives.",
            Minor: "Sem 8 Minor uses 802 (or 803 in Biotech).",
            OJT: "Sem 8 On-the-Job Training uses OJT8, 808A, or 808.",
            RP: "Sem 8 Research Project (Honours with Research) uses RP8, 808B, or 808."
        }
    }
};

function getSemesterRule(sem) {
    const num = parseInt(String(sem || '').replace(/[^0-9]/g, ''), 10);
    return NEP_SEMESTER_RULES[num] || null;
}

function getPortalCourseTypesForSemester(sem) {
    const rule = getSemesterRule(sem);
    return rule ? rule.portalCourseTypes : ["Major", "Minor", "Multi"];
}

function getUploadSubjectsForSemester(sem) {
    const rule = getSemesterRule(sem);
    const core = COMMON_SUBJECTS.filter(s => !GENERAL_SUBJECTS.includes(s)).sort();
    if (!rule) return COMMON_SUBJECTS.slice().sort();
    const general = rule.generalSubjects || [];
    return [...core, ...general];
}

function getUploadCourseTypesForSemester(sem) {
    const rule = getSemesterRule(sem);
    return rule ? rule.uploadCourseTypes : ["Major", "Minor", "Multi"];
}

function getCourseCodeOptions(sem, subject, courseType) {
    const rule = getSemesterRule(sem);
    if (!rule) return { options: [], hint: "" };

    const subjKey = String(subject || '').trim().replace(/\s+/g, '_');
    const isGeneral = GENERAL_SUBJECTS.includes(subjKey);
    const lookupKey = isGeneral ? subjKey : String(courseType || '').trim();
    let options = rule.codes[lookupKey] ? rule.codes[lookupKey].slice() : [];

    // Prioritize 501AIKS for biological science subjects where university syllabi use 501AIKS
    if (String(sem) === '5' && lookupKey === 'Major' && ['Botany', 'Zoology', 'Microbiology'].includes(subjKey)) {
        const order = { '501': 1, '501AIKS': 2, '501A': 3, '501B': 4 };
        options.sort((a, b) => (order[a.code] || 99) - (order[b.code] || 99));
    }

    return {
        options,
        hint: rule.hints[lookupKey] || ""
    };
}

function getUnitOptionsForSelection(sem, subject, courseType, courseCode) {
    const semNum = parseInt(String(sem || '').replace(/[^0-9]/g, ''), 10);
    const subjKey = String(subject || '').trim().replace(/\s+/g, '_');
    const isGeneral = GENERAL_SUBJECTS.includes(subjKey);
    const ct = String(courseType || '').trim();
    const code = String(courseCode || '').trim().toUpperCase();

    // Determine standard unit count based on HNGU NEP-2020 credits/structure
    let unitCount = 4;
    if (ct === 'Internship' || ct === 'OJT' || ct === 'RP' || /^(?:607|(?:OJT|RP)\d|708|808)/.test(code)) {
        unitCount = 0; // Project / Internship / OJT / RP reports & guidelines
    } else if (subjKey === 'English_AEC') {
        unitCount = 3; // Language AEC syllabi list up to 3 units
    } else if (isGeneral || ct === 'Multi') {
        unitCount = 2; // 2-credit SEC / IKS / VAC / Multi theory
    } else if (ct === 'Minor') {
        unitCount = semNum === 5 ? 4 : 2; // Sem 5 Minor is 4T+4P (4 units); other semesters are 2T (2 units)
    }

    const units = [];
    for (let i = 1; i <= unitCount; i++) {
        units.push({ value: String(i), label: `Unit ${i}` });
    }
    units.push({ value: 'General', label: 'Full Subject / Practical / Reference' });
    return units;
}
