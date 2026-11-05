import { useState, useEffect } from 'react';
import { CheckSquare, Download, RotateCcw, FileText, Check, AlertCircle } from 'lucide-react';
import { FileDropzone } from '../FileDropzone';
import { PdfViewer } from '../PdfViewer';
import { getPdfFormFields, fillPdfFormFields, FormFieldItem } from '../../services/editServices';
import { triggerDownload } from '../../lib/pdfUtils';
import { ProcessingStatus } from '../workspace/ProcessingStatus';
import { DownloadCard } from '../workspace/DownloadCard';
import { useUniversalWorkspace } from '../workspace/UniversalToolWorkspace';

export function PdfFormsTool() {
  const workspace = useUniversalWorkspace();
  const [file, setFile] = useState<File | null>(workspace?.uploadedFile || null);
  const [buffer, setBuffer] = useState<ArrayBuffer | null>(workspace?.uploadedBuffer || null);
  const [fields, setFields] = useState<FormFieldItem[]>([]);
  const [formValues, setFormValues] = useState<Record<string, string | boolean>>({});
  const [isLoadingFields, setIsLoadingFields] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [outputBuffer, setOutputBuffer] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    workspace?.setShowPreview(false);
    return () => {
      workspace?.setShowPreview(true);
    };
  }, [workspace]);

  useEffect(() => {
    if (workspace?.uploadedFile && workspace?.uploadedBuffer && !file) {
      handleFileInit(workspace.uploadedFile, workspace.uploadedBuffer);
    }
  }, [workspace?.uploadedFile, workspace?.uploadedBuffer, file]);

  const handleFileInit = async (f: File, b: ArrayBuffer) => {
    setFile(f);
    setBuffer(b);
    setIsLoadingFields(true);
    try {
      const detectedFields = await getPdfFormFields(b);
      setFields(detectedFields);
      const initialVals: Record<string, string | boolean> = {};
      detectedFields.forEach((field) => {
        initialVals[field.name] = field.value;
      });
      setFormValues(initialVals);
    } catch (e: any) {
      setError(e?.message || 'Failed to parse form fields.');
    } finally {
      setIsLoadingFields(false);
    }
  };

  const handleFileSelect = async (files: File[]) => {
    if (files.length === 0) return;
    const f = files[0];
    try {
      const b = await f.arrayBuffer();
      workspace?.setUploadedPdf(f, b);
      handleFileInit(f, b);
    } catch (e: any) {
      setError(e?.message || 'Failed to read file.');
    }
  };

  const handleSaveForm = async () => {
    if (!buffer || !file) return;
    setIsProcessing(true);
    setError(null);

    try {
      await new Promise((r) => setTimeout(r, 450));
      const out = await fillPdfFormFields(buffer, formValues);
      setOutputBuffer(out);
      setIsProcessing(false);
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Failed to save completed form.');
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setBuffer(null);
    setFields([]);
    setFormValues({});
    setOutputBuffer(null);
    setError(null);
    workspace?.setUploadedPdf(null, null);
  };

  if (!file || !buffer) {
    return (
      <FileDropzone
        onFilesSelected={handleFileSelect}
        label="Select PDF Form"
        sublabel="or drop your interactive form, tax document, or application"
        helperText="AcroForm support · Fast client-side form completion"
      />
    );
  }

  if (isProcessing) {
    return <ProcessingStatus statusMessage="Saving completed interactive form values into PDF..." />;
  }

  if (outputBuffer) {
    return (
      <DownloadCard
        fileName={`filled-${file.name}`}
        fileSize={outputBuffer.byteLength}
        originalSize={buffer.byteLength}
        onDownload={() => triggerDownload(outputBuffer, `filled-${file.name}`)}
        onReset={handleReset}
        downloadLabel="Download Filled Form"
        successMessage="Form values have been saved into the standard PDF form dictionary."
        customDetails={[
          { label: 'Interactive Fields', value: fields.length },
          { label: 'Form State', value: 'Saved & Editable' }
        ]}
      />
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start font-sans">
      {/* Left: Document View */}
      <div className="lg:col-span-7">
        <div className="bg-white border border-[#dde1f0] rounded-xl p-3 shadow-2xs">
          <PdfViewer data={buffer} title={file.name} />
        </div>
      </div>

      {/* Right: Detected Form Fields Editor */}
      <div className="lg:col-span-5 bg-white border border-[#dde1f0] rounded-xl p-6 space-y-5 shadow-2xs">
        <div>
          <h3 className="text-base font-semibold text-[#101936] flex items-center gap-2">
            <CheckSquare className="w-4 h-4 text-[#2f4bff]" />
            <span>Interactive Form Fields</span>
          </h3>
          <p className="text-xs text-[#56608a] mt-0.5">
            {isLoadingFields
              ? 'Scanning document for AcroForm fields...'
              : fields.length > 0
              ? `Detected ${fields.length} interactive form ${fields.length === 1 ? 'field' : 'fields'}.`
              : 'No standard AcroForm fields found in this document.'}
          </p>
        </div>

        {fields.length === 0 && !isLoadingFields ? (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs leading-relaxed">
            This document does not contain predefined interactive form fields. You can also use the <strong>Edit PDF</strong> tool to place custom text anywhere on this document.
          </div>
        ) : (
          <div className="space-y-3.5 max-h-[440px] overflow-y-auto pr-1">
            {fields.map((field) => (
              <div key={field.name} className="space-y-1">
                <label className="text-xs font-semibold text-[#101936] block truncate">
                  {field.name}
                </label>

                {field.type === 'checkbox' ? (
                  <label className="flex items-center gap-2 text-xs text-[#101936] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(formValues[field.name])}
                      onChange={(e) => setFormValues({ ...formValues, [field.name]: e.target.checked })}
                      className="rounded accent-[#2f4bff]"
                    />
                    <span>Checked</span>
                  </label>
                ) : field.type === 'dropdown' ? (
                  <select
                    value={String(formValues[field.name] || '')}
                    onChange={(e) => setFormValues({ ...formValues, [field.name]: e.target.value })}
                    className="w-full px-3 py-2 bg-[#f6f7fb] border border-[#dde1f0] rounded-lg text-xs outline-none focus:border-[#2f4bff] focus:bg-white transition-colors"
                  >
                    {field.options?.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={String(formValues[field.name] || '')}
                    onChange={(e) => setFormValues({ ...formValues, [field.name]: e.target.value })}
                    placeholder={`Enter ${field.name}...`}
                    className="w-full px-3 py-2 bg-[#f6f7fb] border border-[#dde1f0] rounded-lg text-xs outline-none focus:border-[#2f4bff] focus:bg-white text-[#101936] transition-colors"
                  />
                )}
              </div>
            ))}
          </div>
        )}

        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
            {error}
          </div>
        )}

        <button
          onClick={handleSaveForm}
          disabled={fields.length === 0}
          className="w-full h-11 bg-[#101936] hover:bg-[#2f4bff] text-white font-medium text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs disabled:opacity-40"
        >
          <Download className="w-4 h-4" />
          <span>Save & Export Form</span>
        </button>
      </div>
    </div>
  );
}
