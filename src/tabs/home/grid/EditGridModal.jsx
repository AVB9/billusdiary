// src/tabs/home/grid/EditGridModal.jsx
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import SystemModal from '@modals/SystemModal';
import Pill from '@ui/Pill';
import PillTray from '@ui/PillTray';
import { WIDGET_DICTIONARY } from '@widgets/WidgetRegistry';

const CATEGORY_ORDER = ['Core', 'Play'];

/**
 * Widget selection modal grouped by Core and Play categories.
 * Stateless — each pill click toggles liveLayout directly in Grid.jsx.
 */
export default function EditGridModal({ isOpen, onClose, layout = [], onToggle }) {
    const entries = Object.entries(WIDGET_DICTIONARY);

    return (
        <SystemModal
            isOpen={isOpen}
            onClose={onClose}
            onConfirm={onClose}
            title="Edit Widgets"
            subtitle="Tap a widget to add or remove it from your workspace."
            confirmText="Done"
        >
            <Stack spacing={2.25}>
                {CATEGORY_ORDER.map((category) => {
                    const items = entries.filter(
                        ([, cfg]) => (cfg.category || 'Core') === category
                    );
                    if (!items.length) return null;

                    return (
                        <Box key={category}>
                            <Typography
                                sx={{
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                    letterSpacing: '0.06em',
                                    textTransform: 'uppercase',
                                    color: 'var(--color-text-muted)',
                                    mb: 1,
                                    pl: 0.25,
                                }}
                            >
                                {category}
                            </Typography>
                            <PillTray layout="brick">
                                {items.map(([widgetKey, cfg]) => {
                                    const isActive = layout.some((w) => w.type === widgetKey);
                                    return (
                                        <Pill
                                            key={widgetKey}
                                            label={cfg?.name || widgetKey}
                                            isActive={isActive}
                                            onClick={() => onToggle(widgetKey)}
                                        />
                                    );
                                })}
                            </PillTray>
                        </Box>
                    );
                })}
            </Stack>
        </SystemModal>
    );
}
