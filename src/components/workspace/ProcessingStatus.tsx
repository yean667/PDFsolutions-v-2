import { PdfProcessingAnimation } from '../ui/LoadingAnimations';

export interface ProcessingStatusProps {
  statusMessage?: string;
  progressPercent?: number; // 0 to 100
  onCancel?: () => void;
  subMessage?: string;
  currentStep?: string;
}

export function ProcessingStatus({
  statusMessage = 'Processing your PDF...',
  progressPercent,
  onCancel,
  subMessage = 'Running locally in your browser sandbox — your files never leave your device.',
  currentStep,
}: ProcessingStatusProps) {
  return (
    <PdfProcessingAnimation
      statusMessage={statusMessage}
      progressPercent={progressPercent}
      onCancel={onCancel}
      subMessage={subMessage}
      currentStep={currentStep}
    />
  );
}
