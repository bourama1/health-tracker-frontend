import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  Snackbar,
} from '@mui/material';

let show = () => {};

/** Shows a small notice at the bottom of the page. */
export const notify = (message, severity = 'success') =>
  show({ notice: { message, severity } });

/** Asks before something is lost. Resolves to true when the user agrees. */
export const ask = (question, action = 'Delete') =>
  new Promise((resolve) =>
    show({ question: { text: question, action, resolve } })
  );

/** Draws what notify() and ask() want to say. The app has exactly one. */
export default function Notices() {
  const [{ notice, question }, setState] = useState({});
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [questionOpen, setQuestionOpen] = useState(false);

  useEffect(() => {
    show = (next) => {
      setState((old) => ({ ...old, ...next }));
      if (next.notice) setNoticeOpen(true);
      else setQuestionOpen(true);
    };
    return () => {
      show = () => {};
    };
  }, []);

  const answer = (agreed) => {
    setQuestionOpen(false);
    question.resolve(agreed);
  };
  const closeNotice = (event, reason) => {
    if (reason !== 'clickaway') setNoticeOpen(false);
  };

  return (
    <>
      <Dialog open={questionOpen} onClose={() => answer(false)} maxWidth="xs">
        <DialogContent>
          <DialogContentText color="text.primary">
            {question?.text}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => answer(false)} autoFocus>
            Keep
          </Button>
          <Button onClick={() => answer(true)} color="error">
            {question?.action}
          </Button>
        </DialogActions>
      </Dialog>
      <Snackbar
        open={noticeOpen}
        autoHideDuration={6000}
        onClose={closeNotice}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          onClose={closeNotice}
          severity={notice?.severity}
          variant="filled"
        >
          {notice?.message}
        </Alert>
      </Snackbar>
    </>
  );
}
