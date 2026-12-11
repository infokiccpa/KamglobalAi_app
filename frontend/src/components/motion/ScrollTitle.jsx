/** Scroll-linked heading. Each word rises as the line enters the viewport. */
export const ScrollTitle = ({ as: Tag = 'h2', id, className, lines }) => {
    let index = 0;

    return (
        <Tag id={id} className={className}>
            {lines.map((line) => {
                const value = typeof line === 'string' ? line : line.text;
                const accent = typeof line === 'object' && line.accent;
                const words = value.split(' ').filter(Boolean);
                return (
                    <span className={'hm-line' + (accent ? ' is-accent' : '')} key={value}>
                        {words.map((word) => {
                            const step = index;
                            index += 1;
                            return (
                                <span className="hm-word" key={`${value}-${word}-${step}`}>
                                    <span
                                        className={'hm-word-inner rv-word-inner' + (accent ? ' rv-accent' : '')}
                                        style={{ '--i': step }}
                                    >
                                        {word}
                                    </span>
                                </span>
                            );
                        })}
                    </span>
                );
            })}
        </Tag>
    );
};
