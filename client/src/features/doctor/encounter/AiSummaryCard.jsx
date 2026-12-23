import { useEffect, useState } from 'react';
import { Badge, Button, Card, Textarea } from '../../../components/ui/index.js';

/** An AI-drafted visit summary that stays a draft until the clinician has read and approved it. */
export const AiSummaryCard = ({ summary, isSigned, isBusy, busy, onGenerate, onApprove }) => {
  const status = summary?.status ?? 'none';
  const [text, setText] = useState(summary?.generatedText ?? '');

  useEffect(() => {
    setText(summary?.generatedText ?? '');
  }, [summary]);

  return (
    <Card
      title="AI visit summary"
      icon="auto_awesome"
      action={
        status === 'approved_by_clinician' ? (
          <Badge tone="success" icon="verified">Approved</Badge>
        ) : (
          status === 'unapproved_draft' && <Badge tone="attention">Draft, not approved</Badge>
        )
      }
    >
      {status === 'none' ? (
        <p className="text-sm text-on-surface-variant">
          {isSigned
            ? 'No summary was created for this visit.'
            : 'Drafts a short summary from the notes you have written. The patient sees it only after you approve it.'}
        </p>
      ) : status === 'approved_by_clinician' ? (
        <p className="whitespace-pre-line text-sm">{summary.generatedText}</p>
      ) : (
        <Textarea
          label="Check and correct before approving"
          rows={9}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      )}
      <div className="mt-3 flex flex-wrap gap-2 empty:hidden">
        {status === 'unapproved_draft' && (
          <Button icon="verified" disabled={isBusy || !text.trim()} isLoading={busy === 'approve'} onClick={() => onApprove(text)}>
            Approve summary
          </Button>
        )}
        {!isSigned && (
          <Button variant="outline" icon="auto_awesome" disabled={isBusy} isLoading={busy === 'summary'} onClick={onGenerate}>
            {status === 'none' ? 'Draft summary' : 'Draft again'}
          </Button>
        )}
      </div>
    </Card>
  );
};
