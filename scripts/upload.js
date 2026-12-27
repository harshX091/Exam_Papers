// REPLACE THIS with your actual Cloudflare Worker URL after deploying.
// Example: https://exam-pdf-proxy.your-subdomain.workers.dev
const WORKER_URL = 'https://pdf-upload.harshthakor091.workers.dev';
// ─────────────────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('uploadForm');
    const categorySelect = document.getElementById('category');
    const semesterSelect = document.getElementById('semester');
    const subjectSelect = document.getElementById('subject');
    const courseCodeSelect = document.getElementById('courseCode');
    const customCourseCodeGroup = document.getElementById('customCourseCodeGroup');
    const customCourseCodeInput = document.getElementById('customCourseCode');
    const courseTypeSelect = document.getElementById('courseType');
    const courseTypeGroup = document.getElementById('courseTypeGroup');
    const subjectHint = document.getElementById('subjectHint');
    const courseTypeHint = document.getElementById('courseTypeHint');
    const courseCodeHint = document.getElementById('courseCodeHint');
    const yearGroup = document.getElementById('yearGroup');
    const examTypeGroup = document.getElementById('examTypeGroup');
    const unitGroup = document.getElementById('unitGroup');
    const customTitleGroup = document.getElementById('customTitleGroup');
    const customTitleInput = document.getElementById('customTitle');
    const yearInput = document.getElementById('year');
    const unitNameInput = document.getElementById('unitName');
    const unitHint = document.getElementById('unitHint');
    const submitBtn = document.getElementById('submitBtn');
    const spinner = document.getElementById('submitSpinner');
    const statusMessage = document.getElementById('statusMessage');
    const filenamePreview = document.getElementById('filenamePreview');
    const previewText = document.getElementById('previewText');
    const previewPath = document.getElementById('previewPath');
    const btnText = submitBtn.querySelector('span');

    // Populate exam year dropdown (newest first, future-proof)
    const currentYear = Math.max(new Date().getFullYear(), 2026);
    const minYear = 2018;
    yearInput.innerHTML = '<option value="" disabled selected>Select Year</option>';
    for (let y = currentYear; y >= minYear; y--) {
        const option = document.createElement('option');
        option.value = String(y);
        option.textContent = String(y);
        yearInput.appendChild(option);
    }

    // Toggle fields based on category
    categorySelect.addEventListener('change', (e) => {
        const val = e.target.value;
        if (val === 'Papers') {
            yearGroup.style.display = 'flex';
            yearInput.setAttribute('required', 'required');
            examTypeGroup.style.display = 'flex';
            unitGroup.style.display = 'none';
            if (customTitleGroup) customTitleGroup.style.display = 'none';
            unitNameInput.removeAttribute('required');
            unitNameInput.value = '';
        } else if (val === 'Syllabus') {
            yearGroup.style.display = 'none';
            yearInput.removeAttribute('required');
            examTypeGroup.style.display = 'none';
            unitGroup.style.display = 'none';
            if (customTitleGroup) customTitleGroup.style.display = 'none';
            unitNameInput.removeAttribute('required');
            yearInput.value = '';
            unitNameInput.value = '';
        } else if (val === 'Notes') {
            yearGroup.style.display = 'none';
            yearInput.removeAttribute('required');
            examTypeGroup.style.display = 'none';
            unitGroup.style.display = 'flex';
            if (customTitleGroup) customTitleGroup.style.display = 'flex';
            unitNameInput.setAttribute('required', 'required');
            yearInput.value = '';
            populateUnitOptions();
        }
        updatePreview();
    });

    // Populate semester dropdown from shared SEMESTERS in scripts/subjects.js
    const semestersList = typeof SEMESTERS !== 'undefined' ? SEMESTERS : [1, 2, 3, 4, 5, 6, 7, 8];
    semesterSelect.innerHTML = '<option value="" disabled selected>Select Semester</option>';
    semestersList.forEach(sem => {
        const option = document.createElement('option');
        option.value = String(sem);
        option.textContent = `Semester ${sem}`;
        semesterSelect.appendChild(option);
    });

    // COMMON SUBJECTS is now loaded from scripts/subjects.js

    const coreSubjectSelect = document.getElementById('coreSubject');
    const coreSubjectGroup = document.getElementById('coreSubjectGroup');
    const generalSubjectsDisplay = typeof GENERAL_SUBJECTS !== 'undefined'
        ? GENERAL_SUBJECTS.map(s => s.replace(/_/g, ' '))
        : ['English AEC', 'SEC', 'IKS', 'VAC'];

    const COURSE_TYPE_LABELS = {
        Major: 'Major',
        Minor: 'Minor',
        Multi: 'Multi (Multidisciplinary / IDC)',
        Internship: 'Internship (Sem 6 — 607)',
        OJT: 'OJT (On-the-Job Training)',
        RP: 'RP (Research Project)'
    };

    if (coreSubjectSelect) {
        const NON_GENERAL_SUBJECTS = typeof GENERAL_SUBJECTS !== 'undefined'
            ? COMMON_SUBJECTS.filter(s => !GENERAL_SUBJECTS.includes(s))
            : COMMON_SUBJECTS;

        NON_GENERAL_SUBJECTS.slice().sort().forEach(sub => {
            const option = document.createElement('option');
            const displaySub = sub.replace(/_/g, ' ');
            option.value = displaySub;
            option.textContent = displaySub;
            coreSubjectSelect.appendChild(option);
        });
    }

    function getEffectiveCourseCode() {
        if (!courseCodeSelect) return '';
        if (courseCodeSelect.value === '__custom__') {
            return customCourseCodeInput ? customCourseCodeInput.value.trim().toUpperCase() : '';
        }
        return (courseCodeSelect.value || '').trim().toUpperCase();
    }

    function syncCustomCourseCodeVisibility() {
        if (!customCourseCodeGroup || !customCourseCodeInput) return;
        const isCustom = courseCodeSelect.value === '__custom__';
        customCourseCodeGroup.style.display = isCustom ? 'flex' : 'none';
        if (isCustom) {
            customCourseCodeInput.setAttribute('required', 'required');
        } else {
            customCourseCodeInput.removeAttribute('required');
            customCourseCodeInput.value = '';
        }
    }

    function populateUnitOptions() {
        if (!unitNameInput) return;
        const prevUnit = unitNameInput.value;
        const sem = semesterSelect.value;
        const sub = subjectSelect.value;
        const isGeneral = generalSubjectsDisplay.includes(sub);
        const ct = isGeneral ? 'General' : courseTypeSelect.value;
        const code = getEffectiveCourseCode();

        const options = typeof getUnitOptionsForSelection === 'function'
            ? getUnitOptionsForSelection(sem, sub, ct, code)
            : [
                { value: '1', label: 'Unit 1' },
                { value: '2', label: 'Unit 2' },
                { value: '3', label: 'Unit 3' },
                { value: '4', label: 'Unit 4' },
                { value: 'General', label: 'Full Subject / Practical / Reference' }
            ];

        unitNameInput.innerHTML = '<option value="" disabled selected>Select Unit / Section</option>';
        options.forEach(item => {
            const opt = document.createElement('option');
            opt.value = item.value;
            opt.textContent = item.label;
            if (prevUnit === item.value) opt.selected = true;
            unitNameInput.appendChild(opt);
        });

        // Auto-select General when a project/internship course has no numbered units
        if (options.length === 1 && options[0].value === 'General') {
            unitNameInput.value = 'General';
        }

        if (unitHint) {
            const numericUnits = options.filter(o => /^\d+$/.test(o.value)).length;
            if (numericUnits === 0) {
                unitHint.textContent = 'Select Full Subject / Practical / Reference for project, internship, or OJT documents.';
            } else {
                unitHint.textContent = `Required for Unit Notes (${numericUnits} units for this course, or Full Subject / Practical / Reference). Original PDF filename is preserved.`;
            }
        }
    }

    function populateCourseCodes() {
        const sem = semesterSelect.value;
        const sub = subjectSelect.value;
        const isGeneral = generalSubjectsDisplay.includes(sub);
        const ct = isGeneral ? 'General' : courseTypeSelect.value;

        courseCodeSelect.innerHTML = '';

        if (!sem || !sub || (!isGeneral && !ct)) {
            courseCodeSelect.innerHTML = '<option value="" disabled selected>Select course type first</option>';
            courseCodeSelect.disabled = true;
            if (courseCodeHint) {
                courseCodeHint.textContent = 'Automatically matched from Semester and Course Type (e.g. 501, 501A for Sem 5 Major).';
            }
            syncCustomCourseCodeVisibility();
            updatePreview();
            return;
        }

        const result = typeof getCourseCodeOptions === 'function'
            ? getCourseCodeOptions(sem, sub, ct)
            : { options: [], hint: '' };
        const options = result.options || [];

        const placeholder = document.createElement('option');
        placeholder.value = '';
        placeholder.disabled = true;
        placeholder.selected = options.length !== 1;
        placeholder.textContent = options.length ? 'Select Course Code' : 'Choose Custom Code below';
        courseCodeSelect.appendChild(placeholder);

        options.forEach((item, idx) => {
            const opt = document.createElement('option');
            opt.value = item.code;
            opt.textContent = item.label || item.code;
            if (options.length === 1 && idx === 0) {
                opt.selected = true;
            }
            courseCodeSelect.appendChild(opt);
        });

        const customOpt = document.createElement('option');
        customOpt.value = '__custom__';
        customOpt.textContent = 'Other / Custom Code...';
        if (options.length === 0) customOpt.selected = true;
        courseCodeSelect.appendChild(customOpt);

        courseCodeSelect.disabled = false;
        if (courseCodeHint) {
            courseCodeHint.textContent = result.hint || 'Choose the official paper code or select Other / Custom Code.';
        }

        syncCustomCourseCodeVisibility();
        populateUnitOptions();
        updatePreview();
    }

    function updateCourseTypeFlow() {
        const sem = semesterSelect.value;
        const val = subjectSelect.value;
        const isGeneral = generalSubjectsDisplay.includes(val);

        if (!sem || !val) {
            courseTypeGroup.style.display = 'flex';
            courseTypeSelect.innerHTML = '<option value="" disabled selected>Select semester and subject first</option>';
            courseTypeSelect.disabled = true;
            courseTypeSelect.setAttribute('required', 'required');
            if (coreSubjectGroup) {
                coreSubjectGroup.style.display = 'none';
                coreSubjectSelect.removeAttribute('required');
                coreSubjectSelect.value = '';
            }
            populateCourseCodes();
            return;
        }

        if (isGeneral) {
            courseTypeGroup.style.display = 'none';
            courseTypeSelect.innerHTML = '<option value="General" selected>General</option>';
            courseTypeSelect.value = 'General';
            courseTypeSelect.disabled = false;
            courseTypeSelect.removeAttribute('required');

            if (coreSubjectGroup) {
                if (val === 'English AEC') {
                    coreSubjectGroup.style.display = 'none';
                    coreSubjectSelect.removeAttribute('required');
                    coreSubjectSelect.value = '';
                } else {
                    coreSubjectGroup.style.display = 'flex';
                    coreSubjectSelect.setAttribute('required', 'required');
                }
            }
        } else {
            if (coreSubjectGroup) {
                coreSubjectGroup.style.display = 'none';
                coreSubjectSelect.removeAttribute('required');
                coreSubjectSelect.value = '';
            }

            courseTypeGroup.style.display = 'flex';
            const prevType = courseTypeSelect.value;
            const allowedTypes = typeof getUploadCourseTypesForSemester === 'function'
                ? getUploadCourseTypesForSemester(sem)
                : ['Major', 'Minor', 'Multi'];

            courseTypeSelect.innerHTML = '<option value="" disabled selected>Select Course Type</option>';
            allowedTypes.forEach(ct => {
                const opt = document.createElement('option');
                opt.value = ct;
                opt.textContent = COURSE_TYPE_LABELS[ct] || ct;
                if (prevType === ct) opt.selected = true;
                courseTypeSelect.appendChild(opt);
            });
            courseTypeSelect.disabled = false;
            courseTypeSelect.setAttribute('required', 'required');

            if (courseTypeHint) {
                const semNum = parseInt(sem, 10);
                if (semNum === 3) {
                    courseTypeHint.textContent = 'Sem 3 offers Major and Multi (Minor is not offered in Sem 3).';
                } else if (semNum === 4 || semNum === 5) {
                    courseTypeHint.textContent = 'Sem 4–5 offer Major and Minor (Multi / MDC ends after Sem 3).';
                } else if (semNum === 6) {
                    courseTypeHint.textContent = 'Sem 6 offers Major, Minor, and Internship (code 607).';
                } else if (semNum >= 7) {
                    courseTypeHint.textContent = `Sem ${semNum} offers Major, Minor, OJT, and Research Project (RP).`;
                } else {
                    courseTypeHint.textContent = 'Select the course type for this subject.';
                }
            }
        }

        populateCourseCodes();
    }

    function populateSubjectsForSemester() {
        const sem = semesterSelect.value;
        if (!sem) {
            subjectSelect.innerHTML = '<option value="" disabled selected>Select a semester first</option>';
            subjectSelect.disabled = true;
            if (subjectHint) {
                subjectHint.textContent = 'Choose a subject offered in the selected semester.';
            }
            updateCourseTypeFlow();
            return;
        }

        const prevSubject = subjectSelect.value;
        const subjectsForSem = typeof getUploadSubjectsForSemester === 'function'
            ? getUploadSubjectsForSemester(sem)
            : COMMON_SUBJECTS.slice().sort();

        subjectSelect.innerHTML = '<option value="" disabled selected>Select Subject</option>';
        subjectsForSem.forEach(sub => {
            const option = document.createElement('option');
            const displaySub = sub.replace(/_/g, ' ');
            option.value = displaySub;
            option.textContent = displaySub;
            if (prevSubject === displaySub) option.selected = true;
            subjectSelect.appendChild(option);
        });
        subjectSelect.disabled = false;

        if (subjectHint) {
            const semNum = parseInt(sem, 10);
            if (semNum === 5) {
                subjectHint.textContent = 'Note: In Sem 5, IKS is Paper 501A / 501AIKS under your core subject\'s Major course type.';
            } else if (semNum === 6) {
                subjectHint.textContent = 'Sem 6 includes core subjects (with Internship under Course Type) and English AEC.';
            } else if (semNum >= 7) {
                subjectHint.textContent = `Sem ${semNum} includes core subjects with Major, Minor, OJT, and RP.`;
            } else {
                subjectHint.textContent = 'Choose a subject offered in Semester ' + semNum + '.';
            }
        }

        updateCourseTypeFlow();
    }

    semesterSelect.addEventListener('change', populateSubjectsForSemester);
    subjectSelect.addEventListener('change', updateCourseTypeFlow);
    courseTypeSelect.addEventListener('change', populateCourseCodes);
    courseCodeSelect.addEventListener('change', () => {
        syncCustomCourseCodeVisibility();
        populateUnitOptions();
        updatePreview();
    });
    if (customCourseCodeInput) {
        customCourseCodeInput.addEventListener('input', () => {
            populateUnitOptions();
            updatePreview();
        });
    }

    function sanitizeSegment(s) {
        return String(s)
            .replace(/[^a-zA-Z0-9_.\-]/g, '_')
            .replace(/_+/g, '_')
            .replace(/^_+|_+$/g, '');
    }

    function buildTargetDetails() {
        const semester = semesterSelect.value;
        const subjectRaw = (subjectSelect.value || '').trim();
        const courseType = courseTypeSelect.value;
        const coreSubject = coreSubjectSelect ? coreSubjectSelect.value : '';
        const category = categorySelect.value;
        const examType = document.getElementById('examType').value;
        const year = document.getElementById('year').value;
        const unitName = (unitNameInput.value || '').trim();
        const courseCode = getEffectiveCourseCode();
        const newFileName = generateSemanticFilename();

        if (!semester || !subjectRaw || !courseCode || !newFileName) {
            return null;
        }

        const formattedSubject = subjectRaw.replace(/\w\S*/g, txt =>
            txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase()
        );
        const subjectFolder = formattedSubject.replace(/\s+/g, '_');

        let finalCourseType = courseType;
        if (generalSubjectsDisplay.includes(subjectRaw)) {
            finalCourseType = coreSubject ? coreSubject.replace(/\s+/g, '_') : 'General';
        }

        const semesterKey = `Sem_${semester}`;
        const pathParts = [
            'pdfs',
            semesterKey,
            sanitizeSegment(subjectFolder),
            sanitizeSegment(finalCourseType),
            sanitizeSegment(category)
        ];

        if (category === 'Papers' && examType) {
            pathParts.push(sanitizeSegment(examType));
        }

        if (category === 'Notes' && unitName) {
            const unitLabel = unitName === 'General' ? 'General' : `Unit ${unitName}`;
            pathParts.push(sanitizeSegment(`${courseCode} - ${unitLabel}`));
        }

        pathParts.push(newFileName);

        return {
            semesterKey,
            subjectTitle: subjectRaw,
            formattedSubject,
            subjectFolder,
            finalCourseType,
            courseCode,
            category,
            examType,
            year,
            unitName,
            newFileName,
            targetPath: pathParts.join('/')
        };
    }

    // ── Dynamic Filename Generation ──
    function generateSemanticFilename() {
        const subject = subjectSelect.value || '';
        const coreSubject = coreSubjectSelect ? coreSubjectSelect.value : '';
        const courseCode = getEffectiveCourseCode();
        const category = categorySelect.value;
        const examType = document.getElementById('examType').value;
        const year = document.getElementById('year').value;

        if (!subject || !courseCode) return '';

        if (category === 'Notes') {
            const customTitle = customTitleInput ? customTitleInput.value.trim() : '';
            if (customTitle) {
                const cleaned = customTitle
                    .replace(/\.pdf$/i, '')
                    .replace(/[^a-zA-Z0-9.\-_ ]/g, '')
                    .replace(/\s+/g, ' ')
                    .trim();
                if (cleaned) return `${cleaned}.pdf`;
            }
            const fileInput = document.getElementById('pdfFile');
            if (fileInput && fileInput.files.length > 0) {
                const preserved = fileInput.files[0].name
                    .replace(/[^a-zA-Z0-9.\-_ ]/g, '')
                    .replace(/\s+/g, ' ')
                    .trim();
                return preserved || 'Notes.pdf';
            }
            return '[Original_Teacher_Filename].pdf';
        }

        let parts = [];
        // Convert internal underscores to spaces for the filename
        parts.push(subject.replace(/_/g, ' '));

        // Add core subject if it is visible and selected
        if (coreSubjectGroup && coreSubjectGroup.style.display !== 'none' && coreSubject) {
            parts.push(coreSubject.replace(/_/g, ' '));
        }

        parts.push(courseCode);

        if (category === 'Papers') {
            if (examType) parts.push(examType);
            if (year) parts.push(year);
        } else if (category === 'Syllabus') {
            parts.push('Syllabus');
        }

        // Use underscores instead of spaces for better web compatibility
        return parts.join('_').replace(/[^a-zA-Z0-9.\-_]/g, '').replace(/[\s_]+/g, '_') + '.pdf';
    }

    function updatePreview() {
        const fn = generateSemanticFilename();
        if (fn) {
            filenamePreview.style.display = 'block';
            previewText.textContent = fn;
            if (previewPath) {
                const details = buildTargetDetails();
                previewPath.textContent = details ? `Path: ${details.targetPath}` : '';
            }
        } else {
            filenamePreview.style.display = 'none';
            if (previewPath) previewPath.textContent = '';
        }
    }

    async function checkDuplicateTargetPath(semester, category, targetPath) {
        const dataFile = category === 'Papers'
            ? `data/sem_${semester}.json`
            : `data/syllabus_sem_${semester}.json`;
        try {
            const res = await fetch(dataFile, { cache: 'no-cache' });
            if (!res.ok) return false;
            const json = await res.json();
            const targetLower = targetPath.toLowerCase();

            if (category === 'Papers' && Array.isArray(json)) {
                return json.some(entry => String(entry.file || '').toLowerCase() === targetLower);
            }
            if (Array.isArray(json)) {
                return json.some(subj =>
                    Array.isArray(subj.units) && subj.units.some(u =>
                        Array.isArray(u.materials) && u.materials.some(m =>
                            String(m.file || '').toLowerCase() === targetLower
                        )
                    )
                );
            }
        } catch (err) {
            return false;
        }
        return false;
    }

    // ── Live file size checker ────────────────────────────────────────────────
    const pdfFileInput = document.getElementById('pdfFile');
    const fileSizeMsg  = document.getElementById('fileSizeMsg');
    const WARN_MB  = 10;   // amber warning above this
    const BLOCK_MB = 50;   // red error above this (hard limit)

    function checkFileSize() {
        if (!pdfFileInput.files || pdfFileInput.files.length === 0) {
            fileSizeMsg.className = '';
            fileSizeMsg.innerHTML = '';
            return;
        }
        const file = pdfFileInput.files[0];
        const mb = file.size / (1024 * 1024);
        const mbStr = mb.toFixed(1) + ' MB';

        if (mb > BLOCK_MB) {
            fileSizeMsg.className = 'size-error';
            fileSizeMsg.innerHTML = `❌ File is too large (${mbStr}). Maximum allowed is ${BLOCK_MB} MB.<br>
                Please compress it first at <a href="https://ilovepdf.com/compress_pdf" target="_blank" rel="noopener">ilovepdf.com</a> (free, no sign-up).`;
            submitBtn.disabled = true;
        } else if (mb > WARN_MB) {
            fileSizeMsg.className = 'size-warn';
            fileSizeMsg.innerHTML = `⚠️ Large file (${mbStr}). Consider compressing it at 
                <a href="https://ilovepdf.com/compress_pdf" target="_blank" rel="noopener">ilovepdf.com</a> 
                (free) to keep the site fast. You can still submit as-is.`;
            submitBtn.disabled = false;
        } else {
            fileSizeMsg.className = 'size-ok';
            fileSizeMsg.innerHTML = `✅ Good file size (${mbStr}).`;
            submitBtn.disabled = false;
        }
    }

    pdfFileInput.addEventListener('change', checkFileSize);

    // Drag-and-drop support on the PDF input
    pdfFileInput.addEventListener('dragover', (e) => {
        e.preventDefault();
        pdfFileInput.classList.add('drag-over');
    });
    pdfFileInput.addEventListener('dragleave', () => {
        pdfFileInput.classList.remove('drag-over');
    });
    pdfFileInput.addEventListener('drop', (e) => {
        e.preventDefault();
        pdfFileInput.classList.remove('drag-over');
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            pdfFileInput.files = e.dataTransfer.files;
            pdfFileInput.dispatchEvent(new Event('change'));
        }
    });

    // Attach listeners to update live preview
    const previewInputs = [categorySelect, subjectSelect, courseTypeSelect, courseCodeSelect, customCourseCodeInput, customTitleInput, document.getElementById('examType'), document.getElementById('year'), document.getElementById('unitName'), pdfFileInput];
    if (coreSubjectSelect) previewInputs.push(coreSubjectSelect);

    previewInputs.forEach(el => {
        if (el) {
            el.addEventListener('input', updatePreview);
            el.addEventListener('change', updatePreview);
        }
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        if (WORKER_URL.includes('REPLACE_WITH_YOUR')) {
            showError('<strong>Setup Required:</strong> Please update the <code>WORKER_URL</code> in <code>scripts/upload.js</code> after deploying to Cloudflare.');
            return;
        }

        // Reset status
        statusMessage.className = '';
        statusMessage.innerHTML = '';
        statusMessage.style.display = 'none';

        // 1. Get Form Data
        const formData = new FormData(form);
        const semester = formData.get('semester');
        let subject = formData.get('subject');
        const courseType = formData.get('courseType');
        const coreSubject = formData.get('coreSubject');
        const category = formData.get('category');
        const examType = formData.get('examType');
        const year = formData.get('year');
        const unitName = formData.get('unitName');
        const file = formData.get('pdfFile');

        if (!subject) {
            showError('Please select a Subject.');
            return;
        }
        subject = subject.trim();
        const subjectTitle = subject;

        if (category === 'Papers' && !/^\d{4}$/.test(String(year || '').trim())) {
            showError('Please select the Exam Year for past exam papers.');
            return;
        }

        if (category === 'Notes' && !String(unitName || '').trim()) {
            showError('Please select a Unit / Section for these notes.');
            return;
        }

        let courseCodeVal = getEffectiveCourseCode();
        if (!courseCodeVal || !/^(?:\d{3}[A-Z0-9]{0,5}|(?:OJT|RP)\d[A-Z0-9]{0,3})$/.test(courseCodeVal)) {
            showError('Please select a valid Course Code (e.g., 101, 301A, 501AIKS, 607, 701B, OJT7, or RP8).');
            return;
        }

        const isPdfFile = file && (file.type === 'application/pdf' || /\.pdf$/i.test(file.name));
        if (!isPdfFile) {
            showError('Please select a valid PDF file.');
            return;
        }

        // 50 MB limit — safe well within GitHub API's ~75 MB effective ceiling
        if (file.size > 50 * 1024 * 1024) {
            showError('File is too large. Maximum size is 50 MB.');
            return;
        }

        const details = buildTargetDetails();
        if (!details) {
            showError('Please complete all required fields before submitting.');
            return;
        }

        setLoading(true);
        try {
            const {
                semesterKey,
                subjectFolder,
                finalCourseType,
                newFileName,
                targetPath
            } = details;

            const isDuplicate = await checkDuplicateTargetPath(semester, category, targetPath);
            if (isDuplicate) {
                throw new Error(
                    category === 'Notes'
                        ? `A note named "${newFileName}" already exists in this Course Code and Unit (${targetPath}). Rename your file slightly if this is a different note.`
                        : `This ${category.toLowerCase()} file already exists on the site (${targetPath}).`
                );
            }

            // 4. Generate metadata
            const branchName = `upload-${semesterKey.toLowerCase()}-${subjectFolder.toLowerCase()}-${Date.now()}`;
            const commitMsg = `Add ${category} for ${details.formattedSubject} (${semesterKey})`;
            const prBody = `
## New Student Upload
A user has submitted a new academic document for review.

- **Semester:** ${semesterKey}
- **Subject:** ${subjectTitle}
- **Course Type:** ${finalCourseType} ${coreSubject ? '(Core Subject)' : ''}
- **Course Code:** ${courseCodeVal}
- **Type:** ${category} ${category === 'Papers' && examType ? `(${examType})` : ''}
${year ? `- **Year:** ${year}` : ''}
${unitName ? `- **Unit / Section:** ${unitName === 'General' ? 'Full Subject / Practical / Reference' : `Unit ${unitName}`}` : ''}
- **Target Path:** \`${targetPath}\`

Merging this PR will automatically publish the document and regenerate the site data.
            `;

            // 5. Create FormData for raw binary upload
            const payload = new FormData();

            // Pre-read the file into memory. This prevents the "Failed to fetch" error
            // on mobile devices when selecting a virtual file directly from Google Drive.
            let safeFile = file;
            try {
                const arrayBuffer = await file.arrayBuffer();
                safeFile = new File([arrayBuffer], newFileName, { type: file.type });
            } catch (readError) {
                throw new Error("Could not read the file. If you are selecting directly from Google Drive, please download the PDF to your device first before uploading.");
            }

            payload.append('file', safeFile);
            payload.append('targetPath', targetPath);
            payload.append('branchName', branchName);
            payload.append('commitMsg', commitMsg);
            payload.append('prBody', prBody);

            // 6. Send to PROXY Server
            console.log("Sending upload request to proxy...");
            const response = await fetch(`${WORKER_URL}`, {
                method: 'POST',
                // Exclude Content-Type header so the browser sets the correct multipart boundary
                body: payload
            });

            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData.message || `Proxy Error (${response.status})`);
            }

            const data = await response.json();

            showSuccess(
                `✅ PDF submitted! Once validated, it will appear on the site in a few minutes.`
            );
            form.reset();
            categorySelect.dispatchEvent(new Event('change'));
            populateSubjectsForSemester();
            checkFileSize();
            updatePreview();

        } catch (error) {
            console.error('Final upload error details:', error);
            showError(`Error:${error.message}<br><small>If this persists, check your Cloudflare Worker logs.</small>`);
        } finally {
            setLoading(false);
        }
    });

    // ── Helpers ──────────────────────────────────────────────────────────────

    function setLoading(isLoading) {
        submitBtn.disabled = isLoading;
        btnText.style.display = isLoading ? 'none' : 'block';
        spinner.style.display = isLoading ? 'block' : 'none';
    }

    function showError(msg) {
        statusMessage.className = 'error';
        statusMessage.innerHTML = msg;
        statusMessage.style.display = 'block';
    }

    function showSuccess(msg) {
        statusMessage.className = 'success';
        statusMessage.innerHTML = msg;
        statusMessage.style.display = 'block';
    }

    // Pre-fill form from URL query params (e.g. ?sem=5&subject=Physics&coursetype=Major&coursecode=501&category=Papers)
    (function applyUrlPrefill() {
        const urlParams = new URLSearchParams(window.location.search);
        const semParam = (urlParams.get('sem') || '').replace(/[^0-9]/g, '');
        const subParam = (urlParams.get('subject') || '').replace(/_/g, ' ').trim();
        const ctParam = (urlParams.get('coursetype') || '').replace(/_/g, ' ').trim();
        const codeParam = (urlParams.get('coursecode') || '').trim().toUpperCase();
        const catParam = (urlParams.get('category') || '').trim();
        const unitParam = (urlParams.get('unit') || '').trim();

        if (semParam && Array.from(semesterSelect.options).some(o => o.value === semParam)) {
            semesterSelect.value = semParam;
            populateSubjectsForSemester();

            if (subParam) {
                const subMatch = Array.from(subjectSelect.options).find(o => o.value.toLowerCase() === subParam.toLowerCase());
                if (subMatch) {
                    subjectSelect.value = subMatch.value;
                    updateCourseTypeFlow();

                    if (ctParam && !courseTypeSelect.disabled) {
                        const ctMatch = Array.from(courseTypeSelect.options).find(o => o.value.toLowerCase() === ctParam.toLowerCase());
                        if (ctMatch) {
                            courseTypeSelect.value = ctMatch.value;
                            populateCourseCodes();

                            if (codeParam && !courseCodeSelect.disabled) {
                                const codeMatch = Array.from(courseCodeSelect.options).find(o => o.value.toUpperCase() === codeParam);
                                if (codeMatch) {
                                    courseCodeSelect.value = codeMatch.value;
                                    syncCustomCourseCodeVisibility();
                                    populateUnitOptions();
                                    updatePreview();
                                } else if (Array.from(courseCodeSelect.options).some(o => o.value === '__custom__')) {
                                    courseCodeSelect.value = '__custom__';
                                    syncCustomCourseCodeVisibility();
                                    if (customCourseCodeInput) customCourseCodeInput.value = codeParam;
                                    populateUnitOptions();
                                    updatePreview();
                                }
                            }
                        }
                    }
                }
            }
        }

        if (catParam) {
            const catMatch = Array.from(categorySelect.options).find(o => o.value.toLowerCase() === catParam.toLowerCase());
            if (catMatch) {
                categorySelect.value = catMatch.value;
                categorySelect.dispatchEvent(new Event('change'));
            }
        }

        if (unitParam && categorySelect.value === 'Notes') {
            const normalizedUnit = unitParam === '99' ? 'General' : unitParam;
            const unitMatch = Array.from(unitNameInput.options).find(o => o.value.toLowerCase() === normalizedUnit.toLowerCase());
            if (unitMatch) {
                unitNameInput.value = unitMatch.value;
                updatePreview();
            }
        }
    })();
});
