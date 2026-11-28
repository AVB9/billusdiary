// src/tabs/todo/TaskStatusControl.jsx
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';

/**
 * 3-state circular status button: todo -> in-progress -> done -> todo.
 */
export default function TaskStatusControl({
    status = 'todo',
    taskText = '',
    onClick,
    compact = false,
}) {
    const isDone = status === 'done';
    const isInProgress = status === 'in-progress';

    return (
        <IconButton
            type="button"
            size="small"
            aria-label={`Status ${status} for ${taskText}. Tap to cycle`}
            onClick={(e) => {
                e.stopPropagation();
                onClick?.(e);
            }}
            sx={{
                width: compact ? '34px' : '42px',
                height: compact ? '34px' : '42px',
                flexShrink: 0,
                p: 0,
                borderRadius: 'var(--rad-circle)',
                '&:active .status-circle': {
                    transform: 'scale(0.88)',
                },
            }}
        >
            <Box
                component="span"
                className="status-circle"
                sx={{
                    width: compact ? '20px' : '22px',
                    height: compact ? '20px' : '22px',
                    borderRadius: 'var(--rad-circle)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxSizing: 'border-box',
                    transition: 'var(--trans-fast)',
                    border: '2px solid',
                    borderColor: isDone
                        ? 'var(--color-success)'
                        : isInProgress
                          ? 'var(--color-wordle-present)'
                          : 'var(--color-text-muted)',
                    backgroundColor: isDone
                        ? 'var(--color-success)'
                        : isInProgress
                          ? 'color-mix(in srgb, var(--color-wordle-present) 22%, transparent)'
                          : 'transparent',
                }}
            >
                {isDone && (
                    <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="var(--color-text)"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    >
                        <polyline points="20 6 9 17 4 12" />
                    </svg>
                )}
                {isInProgress && (
                    <Box
                        component="span"
                        sx={{
                            width: '8px',
                            height: '8px',
                            borderRadius: 'var(--rad-circle)',
                            backgroundColor: 'var(--color-wordle-present)',
                        }}
                    />
                )}
            </Box>
        </IconButton>
    );
}
