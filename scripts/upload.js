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
    const yearInput = document.getElementById('year');
    const unitNameInput = document.getElementById('unitName');
    const unitTypeSelect = document.getElementById('unitType');
    const submitBtn = document.getElementById('submitBtn');
    const spinner = document.getElementById('submitSpinner');
    const statusMessage = document.getElementById('statusMessage');
    const filenamePreview = document.getElementById('filenamePreview');
    const previewText = document.getElementById('previewText');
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
            unitNameInput.value = '';
        } else if (val === 'Syllabus') {
            yearGroup.style.display = 'none';
            yearInput.removeAttribute('required');
            examTypeGroup.style.display = 'none';
            unitGroup.style.display = 'none';
            yearInput.value = '';
            unitNameInput.value = '';
        } else if (val === 'Notes') {
            yearGroup.style.display = 'none';
            yearInput.removeAttribute('required');
            examTypeGroup.style.display = 'none';
            unitGroup.style.display = 'flex';
            yearInput.value = '';
            autoSuggestUnitDesignation();
        }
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

    function autoSuggestUnitDesignation() {
        if (!unitTypeSelect || categorySelect.value !== 'Notes') return;
        const semNum = parseInt(semesterSelect.value, 10);
        const code = getEffectiveCourseCode();
        if (courseTypeSelect.value !== 'Major' || Number.isNaN(semNum) || semNum < 3) return;
        if (/^\d01$/.test(code)) {
            unitTypeSelect.value = 'Major 1';
        } else if (/^\d01(A|AIKS)$/i.test(code)) {
            unitTypeSelect.value = 'Major 2';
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
        autoSuggestUnitDesignation();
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
        autoSuggestUnitDesignation();
        updatePreview();
    });
    if (customCourseCodeInput) {
        customCourseCodeInput.addEventListener('input', () => {
            autoSuggestUnitDesignation();
            updatePreview();
        });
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
            const fileInput = document.getElementById('pdfFile');
            if (fileInput && fileInput.files.length > 0) {
                return fileInput.files[0].name.replace(/[^a-zA-Z0-9.\-_ ]/g, '').replace(/\s+/g, ' ');
            }
            return '[Original_File_Name].pdf';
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
        } else {
            filenamePreview.style.display = 'none';
        }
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

    // Attach listeners to update live preview
    const previewInputs = [categorySelect, subjectSelect, courseTypeSelect, courseCodeSelect, customCourseCodeInput, document.getElementById('examType'), document.getElementById('year'), document.getElementById('unitName'), pdfFileInput];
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
        const unitType = formData.get('unitType');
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

        let courseCodeVal = getEffectiveCourseCode();
        if (!courseCodeVal || !/^(?:\d{3}[A-Z0-9]{0,5}|(?:OJT|RP)\d[A-Z0-9]{0,3})$/.test(courseCodeVal)) {
            showError('Please select a valid Course Code (e.g., 101, 301A, 501AIKS, 607, 701B, OJT7, or RP8).');
            return;
        }

        if (!file || file.type !== 'application/pdf') {
            showError('Please select a valid PDF file.');
            return;
        }

        // 50 MB limit — safe well within GitHub API's ~75 MB effective ceiling
        if (file.size > 50 * 1024 * 1024) {
            showError('File is too large. Maximum size is 50 MB.');
            return;
        }

        // Format subject for folder path
        subject = subject.replace(/\w\S*/g, txt =>
            txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase()
        );
        const subjectFolder = subject.replace(/\s+/g, '_');

        setLoading(true);
        try {
            // 2. Sanitize filename using dynamic naming logic
            const newFileName = generateSemanticFilename();

            // Determine the final course type to use in the path.
            let finalCourseType = courseType;
            if (generalSubjectsDisplay.includes(subjectTitle)) {
                // If it's a general subject, use the selected Core Subject (e.g. Physics) as the CourseType folder
                // Fallback to "General" if coreSubject is empty for some reason
                finalCourseType = coreSubject ? coreSubject.replace(/\s+/g, '_') : 'General';
            }

            // 3. Build target path: pdfs/{Semester}/{Subject}/{CourseType}/[{UnitType}]/{Category}/[{UnitName}]/file.pdf
            // Sanitize every path segment to avoid spaces/special chars that break URLs.
            function sanitizeSegment(s) {
                return String(s)
                    .replace(/[^a-zA-Z0-9_.\-]/g, '_')  // unsafe chars → _
                    .replace(/_+/g, '_')                  // collapse multiples
                    .replace(/^_+|_+$/g, '');             // strip leading/trailing _
            }

            const semesterKey = `Sem_${semester}`;
            const pathParts = [
                'pdfs',
                semesterKey,
                sanitizeSegment(subjectFolder),
                sanitizeSegment(finalCourseType)
            ];

            // 1. Handle Unit Designation (SEC/IKS/VAC) as a separate folder level if applicable
            // For Major 1/2, we will combine it with the Unit Name instead.
            const isGeneralUnitType = ['SEC', 'IKS', 'VAC'].includes(unitType?.toUpperCase());
            if (unitType && isGeneralUnitType) {
                pathParts.push(sanitizeSegment(unitType));
            }

            // 2. Add Category (Papers, Notes, Syllabus)
            pathParts.push(sanitizeSegment(category));

            // 3. Add Exam Type for Papers
            if (category === 'Papers' && examType) {
                pathParts.push(sanitizeSegment(examType));
            }

            // 4. Construct Unit Name segment (for Notes)
            let displayUnitName = '';
            if (unitName && unitName.trim()) {
                const num = unitName.trim();
                displayUnitName = `Unit ${num}`;
            }

            // 5. If it's a Major designation, prefix it to the unit name (e.g. Major 1 - Unit 1)
            if (unitType && !isGeneralUnitType) {
                if (displayUnitName) {
                    displayUnitName = `${unitType} - ${displayUnitName}`;
                } else {
                    displayUnitName = unitType;
                }
            }

            if (displayUnitName) {
                pathParts.push(sanitizeSegment(displayUnitName));
            }

            pathParts.push(newFileName);
            const targetPath = pathParts.join('/');

            // 4. Generate metadata
            const branchName = `upload-${semesterKey.toLowerCase()}-${subjectFolder.toLowerCase()}-${Date.now()}`;
            const commitMsg = `Add ${category} for ${subject} (${semesterKey})`;
            const prBody = `
## New Student Upload
A user has submitted a new academic document for review.

- **Semester:** ${semesterKey}
- **Subject:** ${subjectTitle}
- **Course Type:** ${finalCourseType} ${coreSubject ? '(Core Subject)' : ''}
- **Course Code:** ${courseCodeVal}
- **Type:** ${category} ${category === 'Papers' && examType ? `(${examType})` : ''}
${year ? `- **Year:** ${year}` : ''}
${unitName ? `- **Unit Number:** ${unitName}` : ''}
${unitType ? `- **Unit Designation:** ${unitType}` : ''}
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
});
