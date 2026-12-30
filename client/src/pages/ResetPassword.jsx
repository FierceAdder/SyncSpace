import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Lock, Mail } from 'lucide-react';
import api from '../api/api';
import Logo from '../components/Logo';
import { useToast } from '../context/ToastContext';
import './Auth.css';

// Without a token in the link this asks for an email; with one, for a new password
export default function ResetPassword() {
  const [token, setToken] = useState(() => window.location.hash.slice(1));
  const [value, setValue] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [loading, setLoading] = useState(false);
  const toast = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (token) {
        toast.success((await api.resetPassword(token, value)).message);
        navigate('/login', { replace: true });
      } else {
        await api.forgotPassword(value.trim());
        setSentTo(value.trim());
      }
    } catch (err) {
      toast.error(err.message || 'Something went wrong');
    }
    setLoading(false);
  };

  const startOver = () => {
    navigate('/reset-password', { replace: true });
    setToken('');
    setValue('');
    setSentTo('');
  };

  const Icon = token ? Lock : Mail;

  return (
    <div className="auth-page auth-page-single">
      <div className="auth-form-side">
        <Link className="auth-home" to="/" aria-label="SyncSpace home"><Logo /> SyncSpace</Link>
        <div className="auth-form-container">
          <div className="auth-form-header" role="status">
            <h1>{token ? 'Choose a new password' : sentTo ? 'Check your email' : 'Reset your password'}</h1>
            <p>
              {token ? 'You will use it the next time you log in'
                : sentTo ? `If ${sentTo} has an account, a link is on its way. It works for 30 minutes.`
                : 'We will email you a link to choose a new one'}
            </p>
          </div>

          {!sentTo && (
            <form className="auth-form" onSubmit={handleSubmit}>
              <div className="form-group">
                <label htmlFor="reset-value">{token ? 'New password' : 'Email'}</label>
                <div className="input-wrapper">
                  <Icon size={16} className="input-icon" />
                  <input
                    key={token ? 'password' : 'email'}
                    id="reset-value"
                    className="input-field"
                    type={token ? 'password' : 'email'}
                    autoComplete={token ? 'new-password' : 'email'}
                    placeholder={token ? '' : 'you@example.com'}
                    value={value}
                    onChange={e => setValue(e.target.value)}
                    required
                    autoFocus
                    style={{ paddingLeft: '40px' }}
                  />
                </div>
              </div>
              <button className="btn-primary" disabled={loading} style={{ width: '100%' }}>
                {loading ? <span className="spinner" /> : <>{token ? 'Save password' : 'Send link'} <ArrowRight size={16} /></>}
              </button>
            </form>
          )}

          <div className="auth-switch">
            {(token || sentTo) && <button className="auth-switch-btn" onClick={startOver}>Send a new link</button>}
            <Link className="auth-switch-btn" to="/login">Back to log in</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
