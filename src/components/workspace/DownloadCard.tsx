import { DownloadReadyState } from '../ui/LoadingAnimations';

export interface DownloadCardProps {
  fileName: string;
  fileSize?: number;
  originalSize?: number;
  onDownload: () => void;
  onReset: () => void;
  successMessage?: string;
  downloadLabel?: string;
  fileExtension?: string;
  customDetails?: { label: string; value: string | number }[];
}

export function DownloadCard({
  fileName,
  fileSize,
  originalSize,
  onDownload,
  onReset,
  successMessage = 'Your document has been processed locally and is ready to save.',
  downloadLabel = 'Download PDF',
  fileExtension = 'PDF',
  customDetails = [],
}: DownloadCardProps) {
  return (
    <DownloadReadyState
      fileName={fileName}
      fileSize={fileSize}
      originalSize={originalSize}
      onDownload={onDownload}
      onReset={onReset}
      successMessage={successMessage}
      downloadLabel={downloadLabel}
      fileExtension={fileExtension}
      customDetails={customDetails}
    />
  );
}
