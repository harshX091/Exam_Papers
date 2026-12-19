/**
 * Cloudflare Worker: GitHub Upload Proxy
 * Handles multipart/form-data PDF uploads and commits them to GitHub via Pull Requests.
 * Validates PDF headers, restricts target paths to pdfs/*.pdf, and blocks overwrites.
 */

const MAX_FILE_BYTES = 50 * 1024 * 1024; // 50 MB

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
    },
  });
}

function isSafePdfPath(targetPath) {
  if (typeof targetPath !== "string") return false;
  const clean = targetPath.replace(/^\/+/, "");
  if (!clean.startsWith("pdfs/") || !/\.pdf$/i.test(clean)) return false;
  if (clean.includes("..") || clean.includes("\\") || clean.includes("//")) return false;
  return /^[a-zA-Z0-9_.\-\/ ]+$/.test(clean);
}

function hasPdfMagicBytes(uint8Array) {
  return (
    uint8Array.length >= 5 &&
    uint8Array[0] === 0x25 && // %
    uint8Array[1] === 0x50 && // P
    uint8Array[2] === 0x44 && // D
    uint8Array[3] === 0x46 && // F
    uint8Array[4] === 0x2d    // -
  );
}

export default {
  async fetch(request, env) {
    // 1. Handle CORS Preflight
    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
        },
      });
    }

    if (request.method !== "POST") {
      return new Response("Method Not Allowed", { status: 405 });
    }

    try {
      // 2. Parse & Validate FormData
      const formData = await request.formData();
      const file = formData.get("file");
      const rawTargetPath = formData.get("targetPath");
      const branchName = formData.get("branchName");
      const commitMsg = formData.get("commitMsg");
      const prBody = formData.get("prBody");

      if (!file || typeof file === "string" || !rawTargetPath || !branchName || !commitMsg) {
        return jsonResponse({ message: "Missing required fields." }, 400);
      }

      const targetPath = String(rawTargetPath).replace(/^\/+/, "");
      if (!isSafePdfPath(targetPath)) {
        return jsonResponse({ message: "Invalid target path. Uploads must be .pdf files inside pdfs/." }, 400);
      }

      if (!/^upload-[a-z0-9_-]{3,80}$/.test(String(branchName))) {
        return jsonResponse({ message: "Invalid branch name." }, 400);
      }

      const GITHUB_TOKEN = env.GITHUB_TOKEN;
      const GITHUB_REPO = "harshX091/Exam_Papers"; // Update this if your repo name changed

      if (!GITHUB_TOKEN) {
        return jsonResponse({ message: "Worker Error: GITHUB_TOKEN is not configured." }, 500);
      }

      // 3. Validate PDF size & magic bytes, then convert to Base64
      const arrayBuffer = await file.arrayBuffer();
      if (arrayBuffer.byteLength > MAX_FILE_BYTES) {
        return jsonResponse({ message: "File is too large. Maximum size is 50 MB." }, 413);
      }

      const uint8Array = new Uint8Array(arrayBuffer);
      if (!hasPdfMagicBytes(uint8Array)) {
        return jsonResponse({ message: "Invalid file: uploaded content is not a valid PDF." }, 400);
      }

      let binaryString = "";
      const chunkSize = 65536;
      for (let i = 0; i < uint8Array.length; i += chunkSize) {
        binaryString += String.fromCharCode.apply(
          null,
          uint8Array.subarray(i, i + chunkSize)
        );
      }
      const base64Content = btoa(binaryString);

      const ghHeaders = {
        "Authorization": `Bearer ${GITHUB_TOKEN}`,
        "Accept": "application/vnd.github.v3+json",
        "User-Agent": "Cloudflare-Worker-Upload-Proxy",
      };

      const encodedTargetPath = targetPath
        .split("/")
        .map((seg) => encodeURIComponent(seg))
        .join("/");

      // --- GitHub API Flow ---

      // A. Get main branch latest SHA (to branch from)
      const mainRefRes = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/git/refs/heads/main`, { headers: ghHeaders });
      if (!mainRefRes.ok) {
        const err = await mainRefRes.json().catch(() => ({}));
        const reason = err.message ? `GitHub returned "${err.message}"` : `Status ${mainRefRes.status}`;
        throw new Error(`Failed to fetch main branch ref (${reason}). Your GITHUB_TOKEN secret in Cloudflare Workers has likely expired or is invalid.`);
      }
      const mainRefData = await mainRefRes.json();
      const mainSha = mainRefData.object.sha;

      // B. Block overwriting an existing file on main
      const fileCheckRes = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/contents/${encodedTargetPath}?ref=main`, { headers: ghHeaders });
      if (fileCheckRes.ok) {
        return jsonResponse(
          { message: `A PDF already exists at ${targetPath}. Please rename your file, check the exam type/year, or contact an admin to replace it.` },
          409
        );
      }
      if (fileCheckRes.status !== 404) {
        const err = await fileCheckRes.json().catch(() => ({}));
        throw new Error(`Failed to verify target path: ${err.message || fileCheckRes.status}`);
      }

      // C. Create New Branch
      const createBranchRes = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/git/refs`, {
        method: "POST",
        headers: ghHeaders,
        body: JSON.stringify({
          ref: `refs/heads/${branchName}`,
          sha: mainSha,
        }),
      });
      if (!createBranchRes.ok) {
        const err = await createBranchRes.json().catch(() => ({}));
        throw new Error(`Failed to create branch: ${err.message}`);
      }

      // D. Commit New File to Branch (never overwrites)
      const commitRes = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/contents/${encodedTargetPath}`, {
        method: "PUT",
        headers: ghHeaders,
        body: JSON.stringify({
          message: String(commitMsg).slice(0, 120),
          content: base64Content,
          branch: branchName,
        }),
      });

      if (!commitRes.ok) {
        const err = await commitRes.json().catch(() => ({}));
        throw new Error(`GitHub File creation failed: ${err.message}`);
      }

      // E. Create Pull Request for Review
      const prRes = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/pulls`, {
        method: "POST",
        headers: ghHeaders,
        body: JSON.stringify({
          title: String(commitMsg).slice(0, 120),
          body: String(prBody || ""),
          head: branchName,
          base: "main",
        }),
      });

      if (!prRes.ok) {
        const err = await prRes.json().catch(() => ({}));
        throw new Error(`Failed to create PR: ${err.message}`);
      }

      const prData = await prRes.json();
      return jsonResponse({ success: true, prUrl: prData.html_url }, 200);

    } catch (error) {
      return jsonResponse({ message: error.message }, 500);
    }
  },
};
