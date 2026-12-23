/** Renders the small subset of Markdown used by medication guides: headings, lists and **bold**. */
const renderInline = (text) =>
  text
    .split(/(\*\*.+?\*\*)/g)
    .map((part, index) =>
      part.startsWith('**') && part.endsWith('**') ? <strong key={index}>{part.slice(2, -2)}</strong> : part
    );

export const GuideText = ({ text }) => (
  <div className="space-y-1.5 text-sm leading-relaxed">
    {text
      .split('\n')
      .filter((line) => line.trim() && !/^-{3,}$/.test(line.trim()))
      .map((line, index) => {
        const content = line.trim();
        if (content.startsWith('#')) {
          return (
            <h4 key={index} className="pt-2 font-semibold text-primary first:pt-0">
              {renderInline(content.replace(/^#+\s*/, ''))}
            </h4>
          );
        }
        if (/^[-*]\s/.test(content)) {
          return (
            <p key={index} className="flex gap-2 pl-4">
              <span aria-hidden="true">•</span>
              <span>{renderInline(content.slice(2))}</span>
            </p>
          );
        }
        return (
          <p key={index} className={/^\d+\./.test(content) ? 'pt-2' : undefined}>
            {renderInline(content)}
          </p>
        );
      })}
  </div>
);
