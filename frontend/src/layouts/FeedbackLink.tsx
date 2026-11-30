import { MessageSquare } from 'lucide-react'
import { useAuth } from '../auth/useAuth'

/** Header link to the external feedback form; hidden unless the server configures one. */
export function FeedbackLink() {
  const { user } = useAuth()
  if (!user?.feedback_url) return null
  return (
    <a className="ar-feedback" href={user.feedback_url} target="_blank" rel="noopener noreferrer">
      <MessageSquare size={16} aria-hidden="true" />
      <span className="ar-feedback__label">Give feedback</span>
    </a>
  )
}
