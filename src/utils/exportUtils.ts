/**
 * Export Utilities for MJE Dashboard
 * 
 * Provides CSV and PDF export functionality for dashboard visuals.
 * 
 * Required npm packages:
 *   npm install jspdf html2canvas
 *   npm install -D @types/html2canvas
 */

// ---------------------------------------------------------------------------
// CSV Export
// ---------------------------------------------------------------------------

/**
 * Convert an array of objects to CSV string.
 * Handles nested objects by flattening keys with dot notation.
 */
export function toCSV<T extends Record<string, any>>(
    data: T[],
    columns?: { key: string; header: string }[]
): string {
    if (!data.length) return '';

    // Determine columns
    const cols = columns ?? Object.keys(data[0]).map(k => ({ key: k, header: k }));
    
    // Header row
    const header = cols.map(c => escapeCSV(c.header)).join(',');
    
    // Data rows
    const rows = data.map(row => 
        cols.map(c => {
            const val = getNestedValue(row, c.key);
            return escapeCSV(formatValue(val));
        }).join(',')
    );

    return [header, ...rows].join('\n');
}

/**
 * Download a CSV string as a file.
 */
export function downloadCSV(csvContent: string, filename: string): void {
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    downloadBlob(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
}

/**
 * Export data to CSV and trigger download.
 */
export function exportToCSV<T extends Record<string, any>>(
    data: T[],
    filename: string,
    columns?: { key: string; header: string }[]
): void {
    const csv = toCSV(data, columns);
    downloadCSV(csv, filename);
}

// ---------------------------------------------------------------------------
// PNG Export
// ---------------------------------------------------------------------------

/**
 * Export a DOM element to PNG.
 */
export async function exportToPNG(
    element: HTMLElement,
    filename: string,
    options: {
        scale?: number;
        backgroundColor?: string;
    } = {}
): Promise<void> {
    const { scale = 2, backgroundColor = '#ffffff' } = options;
    const html2canvasModule = await import('html2canvas');
    const html2canvas = html2canvasModule.default;

    const canvas = await html2canvas(element, {
        scale,
        useCORS: true,
        logging: false,
        backgroundColor,
    });

    const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((value) => {
            if (!value) {
                reject(new Error('Failed to generate PNG blob'));
                return;
            }
            resolve(value);
        }, 'image/png');
    });

    downloadBlob(blob, filename.endsWith('.png') ? filename : `${filename}.png`);
}

// ---------------------------------------------------------------------------
// PDF Export (using html2canvas + jspdf)
// ---------------------------------------------------------------------------

/**
 * Export a DOM element to PDF.
 * 
 * @param element - The DOM element to capture (e.g., a chart container)
 * @param filename - Output filename without extension
 * @param options - PDF options
 */
export async function exportToPDF(
    element: HTMLElement,
    filename: string,
    options: {
        orientation?: 'portrait' | 'landscape';
        format?: 'a4' | 'letter' | 'a3';
        title?: string;
        scale?: number;
    } = {}
): Promise<void> {
    const { orientation = 'landscape', format = 'a4', title, scale = 2 } = options;

    // Dynamically import to keep bundle size small
    const [html2canvasModule, jsPDFModule] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
    ]);
    
    const html2canvas = html2canvasModule.default;
    const jsPDF = jsPDFModule.jsPDF;

    // Capture the element as canvas
    const canvas = await html2canvas(element, {
        scale,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
    });

    const imgData = canvas.toDataURL('image/png');
    const imgWidth = canvas.width;
    const imgHeight = canvas.height;

    // Create PDF
    const pdf = new jsPDF({
        orientation,
        unit: 'mm',
        format,
    });

    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();

    // Calculate dimensions to fit the image
    const margin = 10;
    const availableWidth = pdfWidth - 2 * margin;
    const availableHeight = pdfHeight - 2 * margin - (title ? 15 : 0);
    
    const imgRatio = imgWidth / imgHeight;
    const availableRatio = availableWidth / availableHeight;

    let finalWidth: number;
    let finalHeight: number;

    if (imgRatio > availableRatio) {
        // Image is wider relative to available space
        finalWidth = availableWidth;
        finalHeight = availableWidth / imgRatio;
    } else {
        // Image is taller relative to available space
        finalHeight = availableHeight;
        finalWidth = availableHeight * imgRatio;
    }

    // Add title if provided
    let yOffset = margin;
    if (title) {
        pdf.setFontSize(14);
        pdf.setFont('helvetica', 'bold');
        pdf.text(title, margin, yOffset + 5);
        yOffset += 15;
    }

    // Center the image
    const xOffset = margin + (availableWidth - finalWidth) / 2;

    pdf.addImage(imgData, 'PNG', xOffset, yOffset, finalWidth, finalHeight);

    // Download
    pdf.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

/**
 * Export chart data to PDF with a data table.
 * Creates a more data-centric PDF with the chart and a data table.
 */
export async function exportChartWithDataToPDF<T extends Record<string, unknown>>(
    chartElement: HTMLElement,
    data: T[],
    filename: string,
    options: {
        title?: string;
        columns?: { key: string; header: string }[];
    } = {}
): Promise<void> {
    const { title, columns } = options;

    const [html2canvasModule, jsPDFModule] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
    ]);
    
    const html2canvas = html2canvasModule.default;
    const jsPDF = jsPDFModule.jsPDF;

    // Capture chart
    const canvas = await html2canvas(chartElement, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
    });

    const imgData = canvas.toDataURL('image/png');

    // Create PDF
    const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
    });

    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();
    const margin = 10;

    // Add title
    let yOffset = margin;
    if (title) {
        pdf.setFontSize(16);
        pdf.setFont('helvetica', 'bold');
        pdf.text(title, margin, yOffset + 6);
        yOffset += 14;
    }

    // Add timestamp
    pdf.setFontSize(9);
    pdf.setFont('helvetica', 'normal');
    pdf.setTextColor(128, 128, 128);
    pdf.text(`Generated: ${new Date().toLocaleString()}`, margin, yOffset);
    pdf.setTextColor(0, 0, 0);
    yOffset += 8;

    // Add chart image (scaled to fit upper portion)
    const imgRatio = canvas.width / canvas.height;
    const chartWidth = Math.min(pdfWidth - 2 * margin, 180);
    const chartHeight = chartWidth / imgRatio;
    pdf.addImage(imgData, 'PNG', margin, yOffset, chartWidth, Math.min(chartHeight, 80));
    yOffset += Math.min(chartHeight, 80) + 10;

    // Add data table (simple text-based)
    if (data.length > 0) {
        const cols = columns ?? Object.keys(data[0]).slice(0, 6).map(k => ({ key: k, header: k }));
        
        pdf.setFontSize(10);
        pdf.setFont('helvetica', 'bold');
        
        // Table header
        let xPos = margin;
        const colWidth = (pdfWidth - 2 * margin) / cols.length;
        cols.forEach(col => {
            pdf.text(col.header.slice(0, 15), xPos, yOffset);
            xPos += colWidth;
        });
        yOffset += 5;
        
        // Draw header line
        pdf.setDrawColor(200, 200, 200);
        pdf.line(margin, yOffset, pdfWidth - margin, yOffset);
        yOffset += 3;

        // Table rows (limit to fit page)
        pdf.setFont('helvetica', 'normal');
        const maxRows = Math.min(data.length, Math.floor((pdfHeight - yOffset - margin) / 5));
        
        for (let i = 0; i < maxRows; i++) {
            xPos = margin;
            cols.forEach(col => {
                const val = formatValue(getNestedValue(data[i], col.key));
                pdf.text(String(val).slice(0, 20), xPos, yOffset);
                xPos += colWidth;
            });
            yOffset += 5;
        }

        if (data.length > maxRows) {
            yOffset += 3;
            pdf.setFontSize(9);
            pdf.setTextColor(128, 128, 128);
            pdf.text(`... and ${data.length - maxRows} more rows`, margin, yOffset);
        }
    }

    pdf.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

// ---------------------------------------------------------------------------
// Full Dashboard PDF Export (multi-page)
// ---------------------------------------------------------------------------

/**
 * Export the full dashboard to a multi-page PDF.
 * Captures the entire scrollable content and splits it across multiple pages.
 * 
 * @param element - The dashboard content container (scrollable area)
 * @param filename - Output filename without extension
 * @param options - Export options
 */
export async function exportDashboardToPDF(
    element: HTMLElement,
    filename: string,
    options: {
        title?: string;
        filterSummary?: string;
        format?: 'a4' | 'a3' | 'letter';
        scale?: number;
    } = {}
): Promise<void> {
    const { title = 'MJE Analytics Dashboard', filterSummary, format = 'a3', scale = 2 } = options;

    // Dynamically import
    const [html2canvasModule, jsPDFModule] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
    ]);
    
    const html2canvas = html2canvasModule.default;
    const jsPDF = jsPDFModule.jsPDF;

    // Store original styles to restore later
    const originalOverflow = element.style.overflow;
    const originalHeight = element.style.height;
    const originalMaxHeight = element.style.maxHeight;

    // Temporarily make element fully visible (no scroll, show all content)
    element.style.overflow = 'visible';
    element.style.height = 'auto';
    element.style.maxHeight = 'none';

    // Wait for any reflow
    await new Promise(resolve => setTimeout(resolve, 100));

    try {
        // Capture the full element
        const canvas = await html2canvas(element, {
            scale,
            useCORS: true,
            logging: false,
            backgroundColor: '#f8fafc',
            windowHeight: element.scrollHeight,
            height: element.scrollHeight,
            y: 0,
        });

        // Restore original styles
        element.style.overflow = originalOverflow;
        element.style.height = originalHeight;
        element.style.maxHeight = originalMaxHeight;

        // Create PDF in landscape A3 for better fit
        const pdf = new jsPDF({
            orientation: 'landscape',
            unit: 'mm',
            format,
        });

        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = pdf.internal.pageSize.getHeight();
        const margin = 10;
        const headerHeight = 20; // Space for title on first page

        // Calculate scaling to fit width
        const availableWidth = pdfWidth - 2 * margin;
        const imgWidthPx = canvas.width;
        const imgHeightPx = canvas.height;
        const scaleFactor = availableWidth / (imgWidthPx / scale);
        const scaledImgHeight = (imgHeightPx / scale) * scaleFactor;

        // Available height per page (first page has header, subsequent don't)
        const firstPageContentHeight = pdfHeight - margin - headerHeight;
        const subsequentPageContentHeight = pdfHeight - 2 * margin;

        // Convert pixel heights to mm for slicing
        const pxPerMm = (imgHeightPx / scale) / scaledImgHeight;

        // Add first page with title
        pdf.setFontSize(18);
        pdf.setFont('helvetica', 'bold');
        pdf.setTextColor(30, 41, 59); // slate-800
        pdf.text(title, margin, margin + 6);

        // Add timestamp and filter summary
        pdf.setFontSize(10);
        pdf.setFont('helvetica', 'normal');
        pdf.setTextColor(100, 116, 139); // slate-500
        const timestamp = new Date().toLocaleString();
        pdf.text(`Generated: ${timestamp}`, margin, margin + 12);
        if (filterSummary) {
            pdf.text(`Filters: ${filterSummary}`, margin, margin + 17);
        }

        pdf.setTextColor(0, 0, 0);

        // Calculate how much of the image fits on each page
        let currentY = 0; // Current position in the source image (in px)
        let pageNum = 0;

        while (currentY < imgHeightPx) {
            const isFirstPage = pageNum === 0;
            const pageContentHeight = isFirstPage ? firstPageContentHeight : subsequentPageContentHeight;
            const pageContentHeightPx = pageContentHeight * pxPerMm * scale;

            // How much to capture for this page
            const sliceHeight = Math.min(pageContentHeightPx, imgHeightPx - currentY);

            if (pageNum > 0) {
                pdf.addPage();
            }

            // Create a temporary canvas for this page slice
            const pageCanvas = document.createElement('canvas');
            pageCanvas.width = imgWidthPx;
            pageCanvas.height = sliceHeight;
            const ctx = pageCanvas.getContext('2d');
            if (ctx) {
                ctx.drawImage(
                    canvas,
                    0, currentY, // Source x, y
                    imgWidthPx, sliceHeight, // Source width, height
                    0, 0, // Dest x, y
                    imgWidthPx, sliceHeight // Dest width, height
                );
            }

            const sliceImgData = pageCanvas.toDataURL('image/png');
            const sliceHeightMm = sliceHeight / pxPerMm / scale;

            const yPos = isFirstPage ? headerHeight : margin;
            pdf.addImage(sliceImgData, 'PNG', margin, yPos, availableWidth, sliceHeightMm);

            currentY += sliceHeight;
            pageNum++;

            // Safety limit to prevent infinite loop
            if (pageNum > 50) break;
        }

        // Download
        pdf.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);

    } catch (error) {
        // Restore original styles on error
        element.style.overflow = originalOverflow;
        element.style.height = originalHeight;
        element.style.maxHeight = originalMaxHeight;
        throw error;
    }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function escapeCSV(val: string): string {
    if (val.includes(',') || val.includes('"') || val.includes('\n')) {
        return `"${val.replace(/"/g, '""')}"`;
    }
    return val;
}

function formatValue(val: unknown): string {
    if (val === null || val === undefined) return '';
    if (typeof val === 'number') {
        // Format numbers with commas for large values
        return val.toLocaleString('en-US', { maximumFractionDigits: 2 });
    }
    if (typeof val === 'boolean') return val ? 'Yes' : 'No';
    if (val instanceof Date) return val.toISOString().split('T')[0];
    return String(val);
}

function getNestedValue(obj: Record<string, unknown>, key: string): unknown {
    return key.split('.').reduce((acc: unknown, part) => {
        if (acc && typeof acc === 'object' && part in acc) {
            return (acc as Record<string, unknown>)[part];
        }
        return undefined;
    }, obj);
}

function downloadBlob(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}
