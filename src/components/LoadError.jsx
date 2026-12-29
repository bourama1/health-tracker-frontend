import { Alert, Button } from '@mui/material';

export default function LoadError({ what, onRetry }) {
  return (
    <Alert
      severity="error"
      sx={{ mb: 2, flexShrink: 0 }}
      action={
        <Button color="inherit" size="small" onClick={onRetry}>
          Try again
        </Button>
      }
    >
      Failed to load {what}
    </Alert>
  );
}
