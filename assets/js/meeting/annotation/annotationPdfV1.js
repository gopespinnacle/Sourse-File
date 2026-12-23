
/*
===========================================================
GPA ORIGINAL PDF CONTROLLER V1
===========================================================
Handles original PDF upload and display inside annotation
workspace. Uses the existing annotation material API.
===========================================================
*/

window.AnnotationPdfV1 = (() => {

    const API =
        "https://academy-backend-eatl.onrender.com/api/annotation-materials";

    let pdfDocument = null;
    let currentPdfPage = 1;
    let rendering = false;
    let pendingPage = null;

    const inputId = "annotationOriginalPdfInput";
    const buttonId = "annotationUploadPdfButton";
    const pdfCanvasId = "annotationOriginalPdfCanvasV1";

    function getToken() {
        return sessionStorage.getItem("token") ||
               localStorage.getItem("token") || "";
    }

    function getMaterialId() {
        const params = new URLSearchParams(location.search);

        const periodId =
            params.get("periodId") ||
            sessionStorage.getItem("assignedPeriodId") ||
            sessionStorage.getItem("currentPeriodId") ||
            sessionStorage.getItem("periodId");

        return periodId
            ? sessionStorage.getItem("gopesAnnotationMaterialId:" + periodId)
            : "";
    }

    function getPdfCanvas() {
        return document.getElementById(pdfCanvasId);
    }

    function setStatus(message) {
        console.log("GPA ORIGINAL PDF:", message);
    }

    async function uploadPdf(file) {

        if (!file) return;

        if (file.type !== "application/pdf" &&
            !file.name.toLowerCase().endsWith(".pdf")) {
            alert("Please select a valid PDF file.");
            return;
        }

        if (file.size > 25 * 1024 * 1024) {
            alert("PDF size must not exceed 25 MB.");
            return;
        }

        const materialId = getMaterialId();

        if (!materialId) {
            alert(
                "Please save the learning material first. " +
                "Then upload the original PDF."
            );
            return;
        }

        const token = getToken();

        if (!token) {
            alert("Please sign in again.");
            return;
        }

        const formData = new FormData();
        formData.append("file", file);

        setStatus("Uploading original PDF...");

        try {

            const response = await fetch(
                `${API}/${encodeURIComponent(materialId)}/original-pdf`,
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token}`
                    },
                    body: formData
                }
            );

            const result = await response.json().catch(() => ({}));

            if (!response.ok || !result.success) {
                throw new Error(
                    result.message || "PDF upload failed."
                );
            }

            if (!result.originalPdf || !result.originalPdf.url) {
                throw new Error("Uploaded PDF URL was not returned.");
            }

            await openPdf(result.originalPdf.url);

            alert("Original PDF uploaded successfully.");

        } catch (error) {

            console.error("GPA PDF UPLOAD ERROR:", error);
            alert(error.message || "Unable to upload PDF.");

        }
    }

    async function openPdf(url) {

        if (!window.pdfjsLib) {
            throw new Error("PDF viewer library is not loaded.");
        }

        const canvas = getPdfCanvas();

        if (!canvas) {
            throw new Error("Original PDF canvas was not found.");
        }

        window.pdfjsLib.GlobalWorkerOptions.workerSrc =
            "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

        // Clear the previous PDF before opening another material.
if (pdfDocument) {
    await pdfDocument.destroy();
    pdfDocument = null;
}

const loadingTask = window.pdfjsLib.getDocument(url);

pdfDocument = await loadingTask.promise;

        currentPdfPage = 1;

        await renderPage(currentPdfPage);

        setStatus(
            "PDF opened. Total pages: " + pdfDocument.numPages
        );
    }

    async function renderPage(pageNumber) {

        if (!pdfDocument) return;

        if (rendering) {
            pendingPage = pageNumber;
            return;
        }

        rendering = true;

        try {

            const page = await pdfDocument.getPage(pageNumber);

            const canvas = getPdfCanvas();
            const workspace =
                document.getElementById("annotationWorkspaceV1");

            if (!canvas || !workspace) return;

            const availableWidth = workspace.clientWidth;
            const availableHeight = workspace.clientHeight;

            const initialViewport = page.getViewport({ scale: 1 });

            const scale = Math.min(
                availableWidth / initialViewport.width,
                availableHeight / initialViewport.height
            );

            const viewport = page.getViewport({ scale });

            const pixelRatio = window.devicePixelRatio || 1;

            canvas.width = Math.floor(viewport.width * pixelRatio);
            canvas.height = Math.floor(viewport.height * pixelRatio);

            canvas.style.width = viewport.width + "px";
            canvas.style.height = viewport.height + "px";

            const context = canvas.getContext("2d");

            context.setTransform(
                pixelRatio, 0, 0, pixelRatio, 0, 0
            );

            await page.render({
                canvasContext: context,
                viewport: viewport
            }).promise;

            currentPdfPage = pageNumber;

        } finally {

            rendering = false;

            if (pendingPage !== null) {
                const nextPage = pendingPage;
                pendingPage = null;
                renderPage(nextPage);
            }
        }
    }

    function init() {

        const button = document.getElementById(buttonId);
        const input = document.getElementById(inputId);

        if (!button || !input) {
            console.warn(
                "GPA PDF: Upload button or file input not found."
            );
            return;
        }

        button.addEventListener("click", () => {
            input.click();
        });

        input.addEventListener("change", async () => {

            const file = input.files && input.files[0];

            if (file) {
                await uploadPdf(file);
            }

            input.value = "";
        });

        console.log("GPA ORIGINAL PDF CONTROLLER READY");
    }

    return {
        init,
        uploadPdf,
        openPdf,
        renderPage
    };

})();
