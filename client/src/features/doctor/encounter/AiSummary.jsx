import { useEffect, useState } from 'react';
import { Button } from '../../../components/ui/Button.jsx';
import { Textarea } from '../../../components/ui/Form.jsx';

/** An AI-drafted visit summary that stays a draft until the clinician has read and approved it. */
export const AiSummary = ({ summary, isSigned, isBusy, isRunning, onGenerate, onApprove }) => {
  const status = summary?.status ?? 'none';
  const [text, setText] = useState(summary?.generatedText ?? '');

  useEffect(() => {
    setText(summary?.generatedText ?? '');
  }, [summary]);

  return (
    <>
      {status === 'none' ? (
        <p className="text-sm text-on-surface-variant">
          {isSigned
            ? 'No summary was created for this visit.'
            : 'Drafts a short summary from the notes you have written. The patient sees it only after you approve it.'}
        </p>
      ) : isSigned || status === 'approved_by_clinician' ? (
        <>
          {status !== 'approved_by_clinician' && (
            <p className="mb-2 text-sm font-medium">Not approved before signing, so the patient does not see it.</p>
          )}
          <p className="whitespace-pre-line text-sm">{summary.generatedText}</p>
        </>
      ) : (
        <Textarea
          label="Check and correct before approving"
          rows={9}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      )}
      <div className="mt-3 flex flex-wrap gap-2 empty:hidden">
        {!isSigned && status === 'unapproved_draft' && (
          <Button icon="verified" disabled={isBusy || !text.trim()} isLoading={isRunning('approve')} onClick={() => onApprove(text)}>
            Approve summary
          </Button>
        )}
        {!isSigned && (
          <Button variant="outline" icon="auto_awesome" disabled={isBusy} isLoading={isRunning('summary')} onClick={onGenerate}>
            {status === 'none' ? 'Draft summary' : 'Draft again'}
          </Button>
        )}
      </div>
    </>
  );
};
