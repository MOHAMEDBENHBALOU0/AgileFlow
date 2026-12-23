import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from '../theme';

// Holds a button's short-lived 'success' or 'error' state, then resets it.
export default function useActionFeedback(duration = motion.feedbackHold) {
  const [feedback, setFeedback] = useState(null);
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const showFeedback = useCallback((kind) => {
    clearTimeout(timer.current);
    setFeedback(kind);
    timer.current = setTimeout(() => setFeedback(null), duration);
  }, [duration]);

  return [feedback, showFeedback];
}
