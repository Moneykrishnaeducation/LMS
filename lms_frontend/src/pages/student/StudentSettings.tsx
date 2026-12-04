import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  User, 
  Mail, 
  Lock, 
  Bell, 
  Save, 
  CheckCircle2, 
  ShieldCheck,
  ShieldAlert,
  Globe,
  UploadCloud,
  FileText,
  MapPin,
  Clock,
  AlertTriangle,
  Eye,
  Trash2,
  Calendar,
  Check,
  X,
  RefreshCw,
  Sparkles,
  ExternalLink,
  ChevronRight,
  Phone,
  FileCheck2,
  Award,
  HelpCircle,
  FileUp,
  Shield,
  Camera,
  KeyRound,
  Copy,
  Smartphone,
  EyeOff
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { 
  StudentVerification, 
  VerificationStatus, 
  IdProofType, 
  AddressProofType 
} from '../../types';
import { getStrongPasswordError } from '../../utils/passwordValidation';

const VALID_SETTINGS_TABS = ['verification', 'profile', 'address', 'notifications', 'security'] as const;
type SettingsTab = (typeof VALID_SETTINGS_TABS)[number];

export const StudentSettings: React.FC = () => {
  const { user, updateUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  // Active Tab (derived from URL ?tab=... with default 'verification')
  const tabParam = searchParams.get('tab');
  const activeTab: SettingsTab = VALID_SETTINGS_TABS.includes(tabParam as SettingsTab)
    ? (tabParam as SettingsTab)
    : 'verification';

  const setActiveTab = (tab: SettingsTab) => {
    setSearchParams({ tab }, { replace: true });
  };

  // Verification & KYC State
  const [verificationLoading, setVerificationLoading] = useState(true);
  const [verification, setVerification] = useState<StudentVerification | null>(null);
  const [verificationStatus, setVerificationStatus] = useState<VerificationStatus>('unverified');
  const [isSubmittingVerification, setIsSubmittingVerification] = useState(false);
  const [reuploadMode, setReuploadMode] = useState(false);

  // Form State: ID Proof
  const [idProofType, setIdProofType] = useState<IdProofType>('national_id');
  const [idProofNumber, setIdProofNumber] = useState('');
  const [idProofFile, setIdProofFile] = useState<File | null>(null);
  const [idProofPreview, setIdProofPreview] = useState<string>('');
  const [idProofName, setIdProofName] = useState<string>('');

  // Form State: Address Proof & Address Details
  const [addressProofType, setAddressProofType] = useState<AddressProofType>('utility_bill');
  const [addressProofFile, setAddressProofFile] = useState<File | null>(null);
  const [addressProofPreview, setAddressProofPreview] = useState<string>('');
  const [addressProofName, setAddressProofName] = useState<string>('');
  
  const [residentialAddress, setResidentialAddress] = useState(user?.profile?.address || '');
  const [city, setCity] = useState(user?.profile?.city || '');
  const [state, setState] = useState(user?.profile?.state || '');
  const [country, setCountry] = useState(user?.profile?.country || '');
  const [postalCode, setPostalCode] = useState(user?.profile?.postal_code || '');
  const [agreementChecked, setAgreementChecked] = useState(false);

  // Personal Profile Fields
  const [firstName, setFirstName] = useState(user?.first_name || '');
  const [lastName, setLastName] = useState(user?.last_name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [username, setUsername] = useState(user?.username || '');
  const [bio, setBio] = useState(user?.profile?.bio || '');
  const [dateOfBirth, setDateOfBirth] = useState(user?.date_of_birth || '');
  const [gender, setGender] = useState<'male' | 'female' | 'other' | 'prefer_not_to_say'>(user?.gender || 'prefer_not_to_say');
  const [timezone, setTimezone] = useState(user?.profile?.timezone || 'UTC');
  const [language, setLanguage] = useState(user?.profile?.language || 'English (US)');

  // Notification Preferences
  const [notifyWebinars, setNotifyWebinars] = useState(true);
  const [notifyAssignments, setNotifyAssignments] = useState(true);
  const [notifyCommunity, setNotifyCommunity] = useState(true);
  const [notifyMarketing, setNotifyMarketing] = useState(false);
  const [notifySecurity, setNotifySecurity] = useState(true);
  const [notifSaving, setNotifSaving] = useState(false);

  // Password / Security Fields
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  // Two-Factor Authentication (2FA) State
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [twoFactorMethod, setTwoFactorMethod] = useState<'email' | 'totp'>('email');
  const [backupCodesRemaining, setBackupCodesRemaining] = useState(0);
  const [twoFactorModalMode, setTwoFactorModalMode] = useState<'setup' | 'disable' | null>(null);
  const [setupMethod, setSetupMethod] = useState<'email' | 'totp'>('email');
  const [setupChallengeReady, setSetupChallengeReady] = useState(false);
  const [setupSecret, setSetupSecret] = useState('');
  const [setupOtpAuthUri, setSetupOtpAuthUri] = useState('');
  const [setupInfo, setSetupInfo] = useState('');
  const [setupError, setSetupError] = useState('');
  const [setupCode, setSetupCode] = useState('');
  const [setupLoading, setSetupLoading] = useState(false);
  const [generatedBackupCodes, setGeneratedBackupCodes] = useState<string[]>([]);
  const [disablePassword, setDisablePassword] = useState('');

  // Toast / Feedback State
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [profileSaving, setProfileSaving] = useState(false);
  const [previewModal, setPreviewModal] = useState<{ title: string; url: string; filename: string } | null>(null);
  const avatarInputRef = React.useRef<HTMLInputElement | null>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file (PNG, JPG, etc.).', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('Image file size must be less than 5MB.', 'error');
      return;
    }
    setAvatarUploading(true);
    try {
      const res = await api.uploadAvatar(file);
      if (res && res.profile_image) {
        if (updateUser) updateUser({ profile_image: res.profile_image });
        showToast('Profile photo updated successfully!');
      } else {
        const reader = new FileReader();
        reader.onload = () => {
          const b64 = reader.result as string;
          if (updateUser) updateUser({ profile_image: b64 });
          showToast('Profile photo updated successfully!');
        };
        reader.readAsDataURL(file);
      }
    } catch {
      showToast('Failed to upload photo.', 'error');
    } finally {
      setAvatarUploading(false);
      if (e.target) e.target.value = '';
    }
  };

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Load user data and verification status dynamically on mount
  useEffect(() => {
    const fetchUserData = async () => {
      setVerificationLoading(true);
      try {
        const [res, currentMe, notifPrefs, tfaStatus] = await Promise.all([
          api.getStudentVerificationStatus().catch(() => null),
          api.getCurrentUser().catch(() => null),
          api.getNotificationPreferences().catch(() => null),
          api.getTwoFactorStatus().catch(() => null),
        ]);

        if (tfaStatus) {
          setTwoFactorEnabled(Boolean(tfaStatus.is_enabled));
          if (tfaStatus.method) setTwoFactorMethod(tfaStatus.method);
          setBackupCodesRemaining(tfaStatus.backup_codes_remaining || 0);
        }

        if (notifPrefs) {
          setNotifyWebinars(Boolean(notifPrefs.webinars_enabled));
          setNotifyAssignments(Boolean(notifPrefs.assignments_enabled));
          setNotifyCommunity(Boolean(notifPrefs.community_enabled));
          setNotifySecurity(Boolean(notifPrefs.security_enabled));
          setNotifyMarketing(Boolean(notifPrefs.marketing_enabled));
        }

        if (currentMe) {
          setFirstName(currentMe.first_name || '');
          setLastName(currentMe.last_name || '');
          setEmail(currentMe.email || '');
          setPhone(currentMe.phone || '');
          setUsername(currentMe.username || '');
          setDateOfBirth(currentMe.date_of_birth || '');
          if (currentMe.gender) setGender(currentMe.gender);
          if (currentMe.is_verified) setVerificationStatus('approved');

          if (currentMe.profile) {
            if (currentMe.profile.bio) setBio(currentMe.profile.bio);
            if (currentMe.profile.timezone) setTimezone(currentMe.profile.timezone);
            if (currentMe.profile.language) setLanguage(currentMe.profile.language);
            if (currentMe.profile.address) setResidentialAddress(currentMe.profile.address);
            if (currentMe.profile.city) setCity(currentMe.profile.city);
            if (currentMe.profile.state) setState(currentMe.profile.state);
            if (currentMe.profile.country) setCountry(currentMe.profile.country);
            if (currentMe.profile.postal_code) setPostalCode(currentMe.profile.postal_code);
          }
        }

        if (res) {
          const req = res.verification;
          setVerification(req);
          if (res.is_verified || req?.status === 'approved') {
            setVerificationStatus('approved');
          } else if (req?.status === 'pending') {
            setVerificationStatus('pending');
          } else if (req?.status === 'rejected') {
            setVerificationStatus('rejected');
          } else {
            setVerificationStatus('unverified');
          }

          if (req) {
            if (req.id_proof_type) setIdProofType(req.id_proof_type);
            if (req.id_proof_number) setIdProofNumber(req.id_proof_number);
            if (req.id_proof_name) setIdProofName(req.id_proof_name);
            if (req.id_proof_file_url || req.id_proof_url) setIdProofPreview(req.id_proof_file_url || req.id_proof_url || '');

            if (req.address_proof_type) setAddressProofType(req.address_proof_type);
            if (req.address_proof_name) setAddressProofName(req.address_proof_name);
            if (req.address_proof_file_url || req.address_proof_url) setAddressProofPreview(req.address_proof_file_url || req.address_proof_url || '');

            if (req.residential_address) setResidentialAddress(req.residential_address);
            if (req.city) setCity(req.city);
            if (req.state) setState(req.state);
            if (req.country) setCountry(req.country);
            if (req.postal_code) setPostalCode(req.postal_code);
          }
        }
      } catch {
        // Fallback
      } finally {
        setVerificationLoading(false);
      }
    };
    fetchUserData();
  }, []);

  // Synchronize when auth user changes
  useEffect(() => {
    if (user) {
      if (!firstName && user.first_name) setFirstName(user.first_name);
      if (!lastName && user.last_name) setLastName(user.last_name);
      if (!email && user.email) setEmail(user.email);
      if (!phone && user.phone) setPhone(user.phone);
      if (!username && user.username) setUsername(user.username);
      if (user.is_verified) {
        setVerificationStatus('approved');
      }
      if (user.profile) {
        if (!bio && user.profile.bio) setBio(user.profile.bio);
        if (!residentialAddress && user.profile.address) setResidentialAddress(user.profile.address);
        if (!city && user.profile.city) setCity(user.profile.city);
        if (!state && user.profile.state) setState(user.profile.state);
        if (!country && user.profile.country) setCountry(user.profile.country);
        if (!postalCode && user.profile.postal_code) setPostalCode(user.profile.postal_code);
        if (!timezone && user.profile.timezone) setTimezone(user.profile.timezone);
        if (!language && user.profile.language) setLanguage(user.profile.language);
      }
    }
  }, [user]);

  // Handle File Uploads with FileReader preview
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, field: 'id' | 'address') => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      showToast('File size exceeds 10MB limit. Please upload a smaller file.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      if (field === 'id') {
        setIdProofFile(file);
        setIdProofName(file.name);
        setIdProofPreview(dataUrl);
      } else {
        setAddressProofFile(file);
        setAddressProofName(file.name);
        setAddressProofPreview(dataUrl);
      }
    };
    reader.readAsDataURL(file);
  };

  // Submit Verification Documents
  const handleSubmitVerification = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!idProofPreview && !idProofFile) {
      showToast('Please upload your ID Proof document.', 'error');
      return;
    }
    if (!addressProofPreview && !addressProofFile) {
      showToast('Please upload your Address Proof document.', 'error');
      return;
    }
    if (!idProofNumber.trim()) {
      showToast('Please enter your ID document number.', 'error');
      return;
    }
    if (!residentialAddress.trim()) {
      showToast('Please provide your residential street address.', 'error');
      return;
    }
    if (!agreementChecked) {
      showToast('Please certify the document declaration before submitting.', 'error');
      return;
    }

    setIsSubmittingVerification(true);
    try {
      const formData = new FormData();
      formData.append('id_proof_type', idProofType);
      formData.append('id_proof_number', idProofNumber.trim());
      if (idProofFile) {
        formData.append('id_proof_file', idProofFile);
      }
      if (idProofPreview && (!idProofFile || !idProofPreview.startsWith('data:'))) {
        formData.append('id_proof_url', idProofPreview);
      }
      formData.append('id_proof_name', idProofName || (idProofFile ? idProofFile.name : ''));

      formData.append('address_proof_type', addressProofType);
      if (addressProofFile) {
        formData.append('address_proof_file', addressProofFile);
      }
      if (addressProofPreview && (!addressProofFile || !addressProofPreview.startsWith('data:'))) {
        formData.append('address_proof_url', addressProofPreview);
      }
      formData.append('address_proof_name', addressProofName || (addressProofFile ? addressProofFile.name : ''));

      formData.append('residential_address', residentialAddress.trim());
      formData.append('city', city.trim());
      formData.append('state', state.trim());
      formData.append('country', country.trim());
      formData.append('postal_code', postalCode.trim());

      const result = await api.submitStudentVerification(formData);
      if (result) {
        setVerification(result);
        setVerificationStatus('pending');
        setReuploadMode(false);
        showToast('Verification request successfully submitted to the Admin team!');
      }
    } catch {
      showToast('Failed to submit verification request. Please try again.', 'error');
    } finally {
      setIsSubmittingVerification(false);
    }
  };

  // Save Personal Profile
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    try {
      const updated = await api.updateCurrentUser({
        first_name: firstName,
        last_name: lastName,
        phone,
        date_of_birth: dateOfBirth || undefined,
        gender,
        profile: {
          bio,
          timezone,
          language,
          address: residentialAddress,
          city,
          state,
          country,
          postal_code: postalCode,
        }
      });
      if (updateUser) {
        updateUser({
          first_name: firstName,
          last_name: lastName,
          phone,
          date_of_birth: dateOfBirth,
          gender,
          profile: {
            id: user?.profile?.id || 0,
            user: user?.id || 0,
            bio,
            timezone,
            language,
            address: residentialAddress,
            city,
            state,
            country,
            postal_code: postalCode,
          }
        });
      }
      showToast('Personal profile and preferences saved successfully!');
    } catch {
      showToast('Failed to save profile changes.', 'error');
    } finally {
      setProfileSaving(false);
    }
  };

  // Save Notification Preferences
  const handleSaveNotifications = async () => {
    setNotifSaving(true);
    try {
      const updated = await api.updateNotificationPreferences({
        webinars_enabled: notifyWebinars,
        assignments_enabled: notifyAssignments,
        community_enabled: notifyCommunity,
        security_enabled: notifySecurity,
        marketing_enabled: notifyMarketing,
      });
      if (updated) {
        setNotifyWebinars(Boolean(updated.webinars_enabled));
        setNotifyAssignments(Boolean(updated.assignments_enabled));
        setNotifyCommunity(Boolean(updated.community_enabled));
        setNotifySecurity(Boolean(updated.security_enabled));
        setNotifyMarketing(Boolean(updated.marketing_enabled));
        window.dispatchEvent(new CustomEvent('notifications:updated'));
        showToast('Notification settings updated and saved!');
      } else {
        showToast('Failed to save notification preferences.', 'error');
      }
    } catch {
      showToast('Failed to save notification preferences.', 'error');
    } finally {
      setNotifSaving(false);
    }
  };

  // Save Password
  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword) {
      showToast('Please enter your current password.', 'error');
      return;
    }
    const strengthError = getStrongPasswordError(newPassword);
    if (strengthError) {
      showToast(strengthError, 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('New passwords do not match.', 'error');
      return;
    }
    if (currentPassword === newPassword) {
      showToast('New password must be different from your current password.', 'error');
      return;
    }

    setPasswordSaving(true);
    try {
      const res = await api.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      showToast(res.message || 'Password updated securely!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      window.dispatchEvent(new CustomEvent('notifications:updated'));
    } catch (err) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      showToast(detail || 'Failed to update password. Verify your current password.', 'error');
    } finally {
      setPasswordSaving(false);
    }
  };

  // Two-Factor Authentication Helpers
  const openTwoFactorModal = () => {
    setSetupError('');
    setSetupInfo('');
    setSetupCode('');
    setSetupSecret('');
    setSetupOtpAuthUri('');
    setSetupChallengeReady(false);
    setGeneratedBackupCodes([]);
    setDisablePassword('');
    if (twoFactorEnabled) {
      setTwoFactorModalMode('disable');
    } else {
      setSetupMethod(twoFactorMethod || 'email');
      setTwoFactorModalMode('setup');
    }
  };

  const handleStartTwoFactorSetup = async (methodOverride?: 'email' | 'totp') => {
    const targetMethod = methodOverride || setupMethod;
    setSetupLoading(true);
    setSetupError('');
    setSetupInfo('');
    try {
      const res = await api.setupTwoFactor(targetMethod);
      setSetupMethod(res.method);
      setSetupSecret(res.secret || '');
      setSetupOtpAuthUri(res.otpauth_uri || '');
      setSetupChallengeReady(true);
      setSetupInfo(
        res.delivery === 'console'
          ? `${res.message} (Development mode: OTP is logged in the backend terminal console.)`
          : res.message
      );
    } catch (err) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setSetupError(detail || 'Unable to start 2FA setup. Please try again.');
    } finally {
      setSetupLoading(false);
    }
  };

  const handleConfirmEnableTwoFactor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!setupCode.trim()) {
      setSetupError('Please enter the 6-digit verification code.');
      return;
    }
    setSetupLoading(true);
    setSetupError('');
    try {
      const res = await api.enableTwoFactor(setupMethod, setupCode.trim());
      setTwoFactorEnabled(true);
      setTwoFactorMethod(res.method);
      setBackupCodesRemaining(res.backup_codes_remaining || res.backup_codes?.length || 0);
      setGeneratedBackupCodes(res.backup_codes || []);
      setSetupInfo(res.message || 'Two-Factor Authentication enabled!');
      window.dispatchEvent(new CustomEvent('notifications:updated'));
      showToast('Two-Factor Authentication enabled!');
    } catch (err) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setSetupError(detail || 'Invalid verification code.');
    } finally {
      setSetupLoading(false);
    }
  };

  const handleConfirmDisableTwoFactor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disablePassword) {
      setSetupError('Please enter your current password.');
      return;
    }
    setSetupLoading(true);
    setSetupError('');
    try {
      const res = await api.disableTwoFactor(disablePassword);
      setTwoFactorEnabled(false);
      setBackupCodesRemaining(0);
      setTwoFactorModalMode(null);
      setDisablePassword('');
      window.dispatchEvent(new CustomEvent('notifications:updated'));
      showToast(res.message || '2FA disabled.');
    } catch (err) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setSetupError(detail || 'Incorrect password. Could not disable 2FA.');
    } finally {
      setSetupLoading(false);
    }
  };

  const studentDisplayCode = user?.student_code || (user?.id ? `STU-${String(user.id).padStart(4, '0')}` : '—');

  return (
    <div className="space-y-6 sm:space-y-8 max-w-6xl pb-12 sm:pb-20 min-w-0">
      {/* Toast Notification */}
      {toastMessage && (
        <div className={`fixed bottom-4 left-4 right-4 sm:left-auto sm:bottom-6 sm:right-6 z-50 px-4 sm:px-5 py-3 sm:py-3.5 rounded-2xl shadow-2xl flex items-center gap-3 border text-xs font-bold transition-all animate-bounce ${
          toastMessage.type === 'success' 
            ? 'bg-slate-900 text-white border-emerald-500/50' 
            : 'bg-rose-900 text-white border-rose-700'
        }`}>
          {toastMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span className="break-words">{toastMessage.text}</span>
        </div>
      )}

      {/* Page Header */}
      <div className="pb-4 sm:pb-6 border-b border-slate-200">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold mb-2">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Student Account, Identity & Privacy Settings</span>
            </div>
            <h1 className="text-xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Settings & Identity Verification
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Manage your personal credentials, contact information, notifications, and submit official ID & Address proof for verified student accreditation.
            </p>
          </div>

          {/* Quick Account Tag */}
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <div className="px-3.5 py-2 rounded-2xl bg-slate-100 border border-slate-200 text-xs">
              <span className="text-slate-400 font-semibold block text-[10px] uppercase">Student ID</span>
              <span className="font-mono font-bold text-slate-800">{studentDisplayCode}</span>
            </div>
            
            <div className={`px-3.5 sm:px-4 py-2 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
              verificationStatus === 'approved'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : verificationStatus === 'pending'
                ? 'bg-amber-50 text-amber-700 border-amber-200'
                : verificationStatus === 'rejected'
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-slate-100 text-slate-600 border-slate-200'
            }`}>
              {verificationStatus === 'approved' && <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />}
              {verificationStatus === 'pending' && <Clock className="w-4 h-4 text-amber-600 animate-pulse shrink-0" />}
              {verificationStatus === 'rejected' && <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />}
              {verificationStatus === 'unverified' && <Shield className="w-4 h-4 text-slate-400 shrink-0" />}
              <span className="capitalize whitespace-nowrap">
                {verificationStatus === 'approved' ? 'Verified Student' : verificationStatus === 'pending' ? 'KYC In Review' : verificationStatus === 'rejected' ? 'KYC Rejected' : 'Unverified'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Status Summary Banner */}
      {verificationStatus === 'approved' ? (
        <div className="bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-100/60 p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-emerald-200 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-emerald-600 text-white flex items-center justify-center font-bold shadow-md shadow-emerald-200 shrink-0">
              <Award className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-extrabold text-emerald-950 text-sm sm:text-base">Identity & Address Verified by Admin</h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-200 text-emerald-800">
                  Accredited
                </span>
              </div>
              <p className="text-xs text-emerald-800/80 mt-0.5 leading-relaxed">
                Your ID Proof and Residential Address have been reviewed and approved by the academic administration. All graduation credentials and official certificate issuance are unlocked.
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              setActiveTab('verification');
              setReuploadMode(true);
            }}
            className="w-full sm:w-auto text-center px-4 py-2 rounded-xl bg-white hover:bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-300 shadow-2xs transition-colors shrink-0 cursor-pointer"
          >
            Update Documents
          </button>
        </div>
      ) : verificationStatus === 'pending' ? (
        <div className="bg-gradient-to-r from-amber-50 via-yellow-50 to-amber-100/60 p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-amber-300 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-amber-500 text-white flex items-center justify-center font-bold shadow-md shadow-amber-200 shrink-0">
              <Clock className="w-5 h-5 sm:w-6 sm:h-6 animate-pulse" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-extrabold text-amber-950 text-sm sm:text-base">Verification Request In Admin Review Queue</h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-200 text-amber-900">
                  Pending
                </span>
              </div>
              <p className="text-xs text-amber-800/80 mt-0.5 leading-relaxed">
                Your ID Proof and Address Proof have been sent to the Admin team. Manual review usually takes 24–48 business hours. You will receive an alert once approved.
              </p>
            </div>
          </div>
          <button
            onClick={() => setActiveTab('verification')}
            className="w-full sm:w-auto text-center px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-md shadow-amber-200 transition-colors shrink-0 cursor-pointer"
          >
            View Submitted Proofs
          </button>
        </div>
      ) : verificationStatus === 'rejected' ? (
        <div className="bg-gradient-to-r from-rose-50 via-red-50 to-rose-100/60 p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-rose-300 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-rose-600 text-white flex items-center justify-center font-bold shadow-md shadow-rose-200 shrink-0">
              <AlertTriangle className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-extrabold text-rose-950 text-sm sm:text-base">Verification Request Needs Correction</h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-rose-200 text-rose-900">
                  Action Required
                </span>
              </div>
              <p className="text-xs text-rose-800/80 mt-0.5 leading-relaxed">
                {verification?.rejection_reason 
                  ? `Admin Feedback: "${verification.rejection_reason}"` 
                  : 'Your submitted documents did not meet our verification criteria. Please upload clear, valid proofs to re-submit.'}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              setActiveTab('verification');
              setReuploadMode(true);
            }}
            className="w-full sm:w-auto text-center px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md shadow-rose-200 transition-colors shrink-0 cursor-pointer"
          >
            Re-submit Documents
          </button>
        </div>
      ) : (
        <div className="bg-gradient-to-r from-slate-50 via-indigo-50/30 to-slate-100 p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0">
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-bold shadow-md shadow-indigo-200 shrink-0">
              <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <h3 className="font-extrabold text-slate-900 text-sm sm:text-base">Complete Identity & Address Verification (KYC)</h3>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                Upload your ID Proof and Address Proof to earn your official Verified Student badge, unlock live masterclass diplomas, and secure platform credentials.
              </p>
            </div>
          </div>
          <button
            onClick={() => setActiveTab('verification')}
            className="w-full sm:w-auto text-center px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-200 transition-colors shrink-0 cursor-pointer"
          >
            Start Verification
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1.5 sm:gap-2 border-b border-slate-200 overflow-x-auto scrollbar-none pb-1">
        <button
          onClick={() => setActiveTab('verification')}
          className={`flex items-center gap-2 px-3 sm:px-4 py-2.5 sm:py-3 text-xs font-bold border-b-2 transition-all shrink-0 cursor-pointer whitespace-nowrap ${
            activeTab === 'verification'
              ? 'border-emerald-600 text-emerald-700 bg-emerald-50/50 rounded-t-xl'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50 rounded-t-xl'
          }`}
        >
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>ID & Address Verification</span>
          {verificationStatus === 'approved' ? (
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
          ) : verificationStatus === 'pending' ? (
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
          ) : verificationStatus === 'rejected' ? (
            <span className="w-2 h-2 rounded-full bg-rose-500"></span>
          ) : null}
        </button>

        <button
          onClick={() => setActiveTab('profile')}
          className={`flex items-center gap-2 px-4 py-3 text-xs font-bold border-b-2 transition-all shrink-0 cursor-pointer ${
            activeTab === 'profile'
              ? 'border-emerald-600 text-emerald-700 bg-emerald-50/50 rounded-t-xl'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50 rounded-t-xl'
          }`}
        >
          <User className="w-4 h-4" />
          <span>Personal Profile</span>
        </button>

        <button
          onClick={() => setActiveTab('address')}
          className={`flex items-center gap-2 px-4 py-3 text-xs font-bold border-b-2 transition-all shrink-0 cursor-pointer ${
            activeTab === 'address'
              ? 'border-emerald-600 text-emerald-700 bg-emerald-50/50 rounded-t-xl'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50 rounded-t-xl'
          }`}
        >
          <MapPin className="w-4 h-4" />
          <span>Residential Address</span>
        </button>

        <button
          onClick={() => setActiveTab('notifications')}
          className={`flex items-center gap-2 px-4 py-3 text-xs font-bold border-b-2 transition-all shrink-0 cursor-pointer ${
            activeTab === 'notifications'
              ? 'border-emerald-600 text-emerald-700 bg-emerald-50/50 rounded-t-xl'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50 rounded-t-xl'
          }`}
        >
          <Bell className="w-4 h-4" />
          <span>Notification Preferences</span>
        </button>

        <button
          onClick={() => setActiveTab('security')}
          className={`flex items-center gap-2 px-4 py-3 text-xs font-bold border-b-2 transition-all shrink-0 cursor-pointer ${
            activeTab === 'security'
              ? 'border-emerald-600 text-emerald-700 bg-emerald-50/50 rounded-t-xl'
              : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50 rounded-t-xl'
          }`}
        >
          <Lock className="w-4 h-4" />
          <span>Security & Passwords</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: ID PROOF & ADDRESS PROOF VERIFICATION                             */}
      {/* ========================================================================= */}
      {activeTab === 'verification' && (
        <div className="space-y-6">
          {/* If already Approved and not in re-upload mode */}
          {verificationStatus === 'approved' && !reuploadMode ? (
            <div className="bg-white p-4 sm:p-8 rounded-2xl sm:rounded-3xl border border-emerald-200 shadow-2xs space-y-5 sm:space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-slate-900 text-sm sm:text-base">Verified Documents on File</h3>
                    <p className="text-xs text-slate-400">Authenticated and approved by administration</p>
                  </div>
                </div>

                <button
                  onClick={() => setReuploadMode(true)}
                  className="w-full sm:w-auto px-3.5 py-2 sm:py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer transition-colors shrink-0"
                >
                  Replace / Re-upload
                </button>
              </div>

              {/* Verified Documents Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
                {/* ID Proof Card */}
                <div className="bg-slate-50 p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-3 min-w-0">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
                    <span className="text-[11px] font-bold uppercase text-slate-400">ID Proof Document</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 uppercase shrink-0">
                      Verified
                    </span>
                  </div>
                  <div className="space-y-1 text-xs">
                    <p className="font-bold text-slate-800 text-sm">
                      {verification?.id_proof_type_display || idProofType.replace('_', ' ').toUpperCase()}
                    </p>
                    <p className="text-slate-500 font-mono break-all">
                      ID Number: <span className="text-slate-800 font-semibold">{verification?.id_proof_number || idProofNumber || '—'}</span>
                    </p>
                    <p className="text-slate-400 text-[11px] break-all">
                      File: {verification?.id_proof_name || idProofName || '—'}
                    </p>
                  </div>
                  {(verification?.id_proof_file_url || verification?.id_proof_url || idProofPreview) && (
                    <button
                      type="button"
                      onClick={() => setPreviewModal({
                        title: 'Verified ID Proof',
                        url: verification?.id_proof_file_url || verification?.id_proof_url || idProofPreview,
                        filename: verification?.id_proof_name || idProofName || 'ID Document'
                      })}
                      className="w-full sm:w-auto justify-center px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-700 border border-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Inspect ID Document</span>
                    </button>
                  )}
                </div>

                {/* Address Proof Card */}
                <div className="bg-slate-50 p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-3 min-w-0">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
                    <span className="text-[11px] font-bold uppercase text-slate-400">Address Proof Document</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 uppercase shrink-0">
                      Verified
                    </span>
                  </div>
                  <div className="space-y-1 text-xs">
                    <p className="font-bold text-slate-800 text-sm">
                      {verification?.address_proof_type_display || addressProofType.replace('_', ' ').toUpperCase()}
                    </p>
                    <p className="text-slate-600 break-words">
                      Address: <span className="text-slate-800 font-semibold">{verification?.residential_address || residentialAddress || '—'}</span>
                    </p>
                    <p className="text-slate-400 text-[11px] break-all">
                      File: {verification?.address_proof_name || addressProofName || '—'}
                    </p>
                  </div>
                  {(verification?.address_proof_file_url || verification?.address_proof_url || addressProofPreview) && (
                    <button
                      type="button"
                      onClick={() => setPreviewModal({
                        title: 'Verified Address Proof',
                        url: verification?.address_proof_file_url || verification?.address_proof_url || addressProofPreview,
                        filename: verification?.address_proof_name || addressProofName || 'Address Document'
                      })}
                      className="w-full sm:w-auto justify-center px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-700 border border-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Inspect Address Proof</span>
                    </button>
                  )}
                </div>
              </div>

              {verification?.admin_notes && (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">Admin Verification Note: </span>
                    <span>{verification.admin_notes}</span>
                  </div>
                </div>
              )}
            </div>
          ) : verificationStatus === 'pending' && !reuploadMode ? (
            /* If Pending Review */
            <div className="bg-white p-4 sm:p-8 rounded-2xl sm:rounded-3xl border border-amber-200 shadow-2xs space-y-5 sm:space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold shrink-0">
                    <Clock className="w-5 h-5 animate-pulse" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-slate-900 text-sm sm:text-base">Verification Request In Progress</h3>
                    <p className="text-xs text-slate-400">
                      {verification?.submitted_at ? `Submitted on ${new Date(verification.submitted_at).toLocaleDateString()}` : 'Submitted'}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setReuploadMode(true)}
                  className="w-full sm:w-auto px-3.5 py-2 sm:py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer transition-colors shrink-0"
                >
                  Edit / Resubmit Files
                </button>
              </div>

              {/* Progress Steps */}
              <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold shrink-0">
                    <Check className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-bold text-slate-800">1. Documents Sent</p>
                    <p className="text-[11px] text-slate-500">ID & Address Proof uploaded</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-amber-500 text-white flex items-center justify-center font-bold shrink-0 animate-pulse">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-bold text-amber-900">2. Admin Verification</p>
                    <p className="text-[11px] text-amber-700">In administrative review queue</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 opacity-50">
                  <div className="w-8 h-8 rounded-full bg-slate-300 text-slate-700 flex items-center justify-center font-bold shrink-0">
                    3
                  </div>
                  <div>
                    <p className="font-bold text-slate-700">3. Verified Badge</p>
                    <p className="text-[11px] text-slate-500">Official accreditation issued</p>
                  </div>
                </div>
              </div>

              {/* Review Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                  <span className="font-bold text-slate-400 uppercase text-[10px]">Submitted ID Proof</span>
                  <p className="font-bold text-slate-800">{idProofType.replace('_', ' ').toUpperCase()}</p>
                  <p className="text-slate-500 font-mono">ID Number: {idProofNumber || '—'}</p>
                  <p className="text-slate-400 text-[11px]">File: {idProofName || '—'}</p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                  <span className="font-bold text-slate-400 uppercase text-[10px]">Submitted Address Proof</span>
                  <p className="font-bold text-slate-800">{addressProofType.replace('_', ' ').toUpperCase()}</p>
                  <p className="text-slate-600">Address: {residentialAddress || '—'}</p>
                  <p className="text-slate-400 text-[11px]">File: {addressProofName || '—'}</p>
                </div>
              </div>
            </div>
          ) : (
            /* Upload / Edit Form */
            <form onSubmit={handleSubmitVerification} className="space-y-6">
              {/* Form Intro Banner */}
              <div className="bg-white p-4 sm:p-8 rounded-2xl sm:rounded-3xl border border-slate-200 shadow-2xs space-y-2">
                <div className="flex items-center gap-2 text-slate-900 font-bold text-sm sm:text-base">
                  <UploadCloud className="w-5 h-5 text-emerald-600 shrink-0" />
                  <h2>Upload Government Identity & Address Proofs</h2>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Please provide clear, legible copies of your government-issued photo ID and proof of residence. Your documents are transmitted encrypted and reviewed exclusively by authorized administrators.
                </p>

                {verificationStatus === 'rejected' && verification?.rejection_reason && (
                  <div className="mt-4 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">Previous Request Rejected by Admin:</p>
                      <p className="mt-0.5 text-rose-700">{verification.rejection_reason}</p>
                    </div>
                  </div>
                )}
              </div>

              {/* CARD 1: ID PROOF UPLOAD */}
              <div className="bg-white p-4 sm:p-8 rounded-2xl sm:rounded-3xl border border-slate-200 shadow-2xs space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-700 font-black text-xs flex items-center justify-center shrink-0">
                      1
                    </span>
                    <h3 className="font-bold text-slate-900 text-sm">Step 1: ID Proof Document</h3>
                  </div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Government Photo ID</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">Select Document Type *</label>
                    <select
                      value={idProofType}
                      onChange={(e) => setIdProofType(e.target.value as IdProofType)}
                      required
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none font-medium"
                    >
                      <option value="national_id">National Identity Card (Aadhaar / SSN / National ID)</option>
                      <option value="passport">International Passport</option>
                      <option value="driving_license">Driver's License</option>
                      <option value="voter_id">Voter Identity Card</option>
                      <option value="other">Other Official Government Photo ID</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">ID / Document Number *</label>
                    <input
                      type="text"
                      placeholder="Enter ID / Document number"
                      value={idProofNumber}
                      onChange={(e) => setIdProofNumber(e.target.value)}
                      required
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none font-mono"
                    />
                  </div>
                </div>

                {/* Upload Drag & Drop Area for ID */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-700">Upload ID Document File *</label>
                  
                  {idProofPreview ? (
                    <div className="p-3.5 sm:p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-white border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                          {idProofPreview.startsWith('data:image') || idProofPreview.includes('http') ? (
                            <img src={idProofPreview} alt="ID Preview" className="w-full h-full object-cover" />
                          ) : (
                            <FileText className="w-7 h-7 text-emerald-600" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 break-all">{idProofName || 'Selected ID File'}</p>
                          <p className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1 mt-0.5">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>File ready for upload</span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0">
                        <button
                          type="button"
                          onClick={() => setPreviewModal({
                            title: 'ID Proof Preview',
                            url: idProofPreview,
                            filename: idProofName || 'ID Document'
                          })}
                          className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200 flex items-center gap-1.5 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Preview</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIdProofFile(null);
                            setIdProofPreview('');
                            setIdProofName('');
                          }}
                          className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold border border-rose-200 flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <label className="border-2 border-dashed border-slate-200 hover:border-emerald-500 rounded-2xl p-6 sm:p-8 flex flex-col items-center justify-center gap-2 bg-slate-50/50 hover:bg-emerald-50/20 cursor-pointer transition-all">
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,application/pdf"
                        onChange={(e) => handleFileChange(e, 'id')}
                        className="hidden"
                      />
                      <div className="w-12 h-12 rounded-2xl bg-white shadow-xs border border-slate-200 flex items-center justify-center text-emerald-600">
                        <FileUp className="w-6 h-6" />
                      </div>
                      <div className="text-center">
                        <p className="text-xs font-bold text-slate-800">
                          Click to browse or drag and drop your ID Document
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          PNG, JPG, WEBP, or PDF up to 10MB
                        </p>
                      </div>
                    </label>
                  )}
                </div>
              </div>

              {/* CARD 2: ADDRESS PROOF UPLOAD */}
              <div className="bg-white p-4 sm:p-8 rounded-2xl sm:rounded-3xl border border-slate-200 shadow-2xs space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-700 font-black text-xs flex items-center justify-center shrink-0">
                      2
                    </span>
                    <h3 className="font-bold text-slate-900 text-sm">Step 2: Address Proof Document & Residence</h3>
                  </div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Proof of Residence</span>
                </div>

                <div className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="font-bold text-slate-700">Select Address Proof Type *</label>
                      <select
                        value={addressProofType}
                        onChange={(e) => setAddressProofType(e.target.value as AddressProofType)}
                        required
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none font-medium"
                      >
                        <option value="utility_bill">Utility Bill (Electricity, Water, Gas, Broadband)</option>
                        <option value="bank_statement">Bank Account Statement (Last 3 Months)</option>
                        <option value="rental_agreement">Registered Rental / Lease Agreement</option>
                        <option value="resident_cert">Municipal Residence Certificate / Property Tax</option>
                        <option value="other">Other Official Government Address Proof</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="font-bold text-slate-700">Country *</label>
                      <input
                        type="text"
                        placeholder="Country"
                        value={country}
                        onChange={(e) => setCountry(e.target.value)}
                        required
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-slate-700">Street Address & Apartment/Suite *</label>
                    <input
                      type="text"
                      placeholder="Enter street address & apartment/suite"
                      value={residentialAddress}
                      onChange={(e) => setResidentialAddress(e.target.value)}
                      required
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-1">
                      <label className="font-bold text-slate-700">City *</label>
                      <input
                        type="text"
                        placeholder="City"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        required
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="font-bold text-slate-700">State / Province *</label>
                      <input
                        type="text"
                        placeholder="State / Province"
                        value={state}
                        onChange={(e) => setState(e.target.value)}
                        required
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="font-bold text-slate-700">Postal / ZIP Code *</label>
                      <input
                        type="text"
                        placeholder="Postal / ZIP Code"
                        value={postalCode}
                        onChange={(e) => setPostalCode(e.target.value)}
                        required
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* Upload Drag & Drop Area for Address */}
                <div className="space-y-2 pt-2">
                  <label className="text-xs font-bold text-slate-700">Upload Address Proof Document *</label>
                  
                  {addressProofPreview ? (
                    <div className="p-3.5 sm:p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-white border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                          {addressProofPreview.startsWith('data:image') || addressProofPreview.includes('http') ? (
                            <img src={addressProofPreview} alt="Address Preview" className="w-full h-full object-cover" />
                          ) : (
                            <FileText className="w-7 h-7 text-emerald-600" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 break-all">{addressProofName || 'Selected Address File'}</p>
                          <p className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1 mt-0.5">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>File ready for upload</span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0">
                        <button
                          type="button"
                          onClick={() => setPreviewModal({
                            title: 'Address Proof Preview',
                            url: addressProofPreview,
                            filename: addressProofName || 'Address Document'
                          })}
                          className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200 flex items-center gap-1.5 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Preview</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAddressProofFile(null);
                            setAddressProofPreview('');
                            setAddressProofName('');
                          }}
                          className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold border border-rose-200 flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <label className="border-2 border-dashed border-slate-200 hover:border-emerald-500 rounded-2xl p-6 sm:p-8 flex flex-col items-center justify-center gap-2 bg-slate-50/50 hover:bg-emerald-50/20 cursor-pointer transition-all">
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,application/pdf"
                        onChange={(e) => handleFileChange(e, 'address')}
                        className="hidden"
                      />
                      <div className="w-12 h-12 rounded-2xl bg-white shadow-xs border border-slate-200 flex items-center justify-center text-emerald-600">
                        <FileUp className="w-6 h-6" />
                      </div>
                      <div className="text-center">
                        <p className="text-xs font-bold text-slate-800">
                          Click to browse or drag and drop your Address Proof
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Utility bill or bank statement in PDF, PNG, JPG (under 10MB)
                        </p>
                      </div>
                    </label>
                  )}
                </div>
              </div>

              {/* CARD 3: DECLARATION & SUBMISSION */}
              <div className="bg-white p-4 sm:p-8 rounded-2xl sm:rounded-3xl border border-slate-200 shadow-2xs space-y-5">
                <label className="flex items-start gap-3 p-3.5 sm:p-4 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer hover:bg-emerald-50/40 transition-colors">
                  <input
                    type="checkbox"
                    checked={agreementChecked}
                    onChange={(e) => setAgreementChecked(e.target.checked)}
                    required
                    className="w-4 h-4 mt-0.5 accent-emerald-600 text-emerald-600 rounded shrink-0"
                  />
                  <div className="text-xs text-slate-600 leading-relaxed">
                    <p className="font-bold text-slate-900">Legal Declaration & Verification Agreement</p>
                    <p className="text-slate-500 mt-0.5">
                      I hereby swear and certify that all information and uploaded documents submitted above are true, unaltered, authentic, and legally belong to me. I authorize the platform administration to verify these records for educational accreditation and certificate validation.
                    </p>
                  </div>
                </label>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pt-2">
                  <p className="text-[11px] text-slate-400 text-center sm:text-left">
                    Once submitted, your request enters the admin queue for evaluation.
                  </p>

                  <button
                    type="submit"
                    disabled={isSubmittingVerification}
                    className="w-full sm:w-auto px-8 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-lg shadow-emerald-200 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {isSubmittingVerification ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Sending Request to Admin...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4" />
                        <span>Submit Documents for Admin Verification</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: PERSONAL PROFILE                                                  */}
      {/* ========================================================================= */}
      {activeTab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="space-y-6">
          <div className="bg-white p-4 sm:p-8 rounded-2xl sm:rounded-3xl border border-slate-200 shadow-2xs space-y-5">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <User className="w-4 h-4 text-emerald-600 shrink-0" />
              <h3 className="font-bold text-slate-900 text-sm">Personal Information & Identity</h3>
            </div>

            {/* Profile Avatar Upload Widget */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-5 p-3.5 sm:p-4 rounded-2xl bg-slate-50 border border-slate-200/80">
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={handleAvatarChange}
              />
              <div className="relative group shrink-0">
                {user?.profile_image ? (
                  <img
                    src={user.profile_image}
                    alt={user.first_name || 'Profile'}
                    className="w-16 h-16 rounded-2xl object-cover ring-2 ring-emerald-500/30"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white font-black text-xl flex items-center justify-center ring-2 ring-emerald-500/30">
                    {(user?.first_name?.[0] || user?.username?.[0] || 'S').toUpperCase()}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={avatarUploading}
                  className="absolute inset-0 bg-black/40 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white cursor-pointer"
                  title="Change photo"
                >
                  <Camera className="w-5 h-5 text-white" />
                </button>
              </div>

              <div className="space-y-1">
                <h4 className="text-xs font-bold text-slate-900">Profile Photo</h4>
                <p className="text-[11px] text-slate-500">
                  Update your public student avatar. Displays in your profile, header, and peer discussions.
                </p>
                <div className="pt-1 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    disabled={avatarUploading}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-2xs active:scale-95 cursor-pointer disabled:opacity-50"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>{avatarUploading ? 'Uploading...' : 'Upload New Photo'}</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-slate-700">First Name *</label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Last Name *</label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Email Address (Login Account)</label>
                <input
                  type="email"
                  value={email}
                  disabled
                  className="w-full px-3.5 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-slate-500 outline-none cursor-not-allowed"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Username</label>
                <input
                  type="text"
                  value={username}
                  disabled
                  className="w-full px-3.5 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-slate-500 outline-none cursor-not-allowed font-mono"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Phone Number</label>
                <input
                  type="tel"
                  placeholder="Phone number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Date of Birth</label>
                <input
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Gender</label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
                >
                  <option value="prefer_not_to_say">Prefer not to say</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Preferred Language</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
                >
                  <option value="English (US)">English (US)</option>
                  <option value="English (UK)">English (UK)</option>
                  <option value="Spanish">Spanish</option>
                  <option value="French">French</option>
                  <option value="German">German</option>
                  <option value="Hindi">Hindi</option>
                </select>
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="font-bold text-slate-700">Timezone</label>
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
                >
                  <option value="America/Los_Angeles (PST)">America/Los Angeles (PST)</option>
                  <option value="America/New_York (EST)">America/New York (EST)</option>
                  <option value="Europe/London (GMT)">Europe/London (GMT)</option>
                  <option value="Europe/Paris (CET)">Europe/Paris (CET)</option>
                  <option value="Asia/Kolkata (IST)">Asia/Kolkata (IST)</option>
                  <option value="Asia/Tokyo (JST)">Asia/Tokyo (JST)</option>
                  <option value="UTC">UTC / Coordinated Universal Time</option>
                </select>
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="font-bold text-slate-700">Bio / Learning Focus</label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Share a short headline about your background and what you are learning..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end pt-3 border-t border-slate-100">
              <button
                type="submit"
                disabled={profileSaving}
                className="w-full sm:w-auto justify-center px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-200 flex items-center gap-2 transition-all cursor-pointer"
              >
                {profileSaving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>Save Profile Changes</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: RESIDENTIAL ADDRESS                                               */}
      {/* ========================================================================= */}
      {activeTab === 'address' && (
        <form onSubmit={handleSaveProfile} className="space-y-6">
          <div className="bg-white p-4 sm:p-8 rounded-2xl sm:rounded-3xl border border-slate-200 shadow-2xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
                <h3 className="font-bold text-slate-900 text-sm">Official Residential Address</h3>
              </div>
              <span className="text-[11px] text-slate-400">Used for certificate records & shipping</span>
            </div>

            <div className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-slate-700">Street Address</label>
                <input
                  type="text"
                  placeholder="Enter street address & apartment/suite"
                  value={residentialAddress}
                  onChange={(e) => setResidentialAddress(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">City</label>
                  <input
                    type="text"
                    placeholder="City"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">State / Province</label>
                  <input
                    type="text"
                    placeholder="State / Province"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Postal / ZIP Code</label>
                  <input
                    type="text"
                    placeholder="Postal / ZIP Code"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none font-mono"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Country</label>
                <input
                  type="text"
                  placeholder="Country"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end pt-3 border-t border-slate-100">
              <button
                type="submit"
                className="w-full sm:w-auto justify-center px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-200 flex items-center gap-2 transition-all cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Save Address Record</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: NOTIFICATIONS                                                     */}
      {/* ========================================================================= */}
      {activeTab === 'notifications' && (
        <div className="bg-white p-4 sm:p-8 rounded-2xl sm:rounded-3xl border border-slate-200 shadow-2xs space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Bell className="w-4 h-4 text-emerald-600 shrink-0" />
            <h3 className="font-bold text-slate-900 text-sm">Notification Preferences & Alerts</h3>
          </div>

          <div className="space-y-3 text-xs">
            <label className="flex items-center justify-between gap-3.5 sm:gap-4 p-3.5 sm:p-4 rounded-2xl bg-slate-50 hover:bg-slate-100/70 cursor-pointer transition-colors">
              <div className="min-w-0">
                <p className="font-bold text-slate-800">Live Webinar & Workshop Reminders</p>
                <p className="text-slate-400 text-[11px] mt-0.5 leading-relaxed">Receive email and push alerts 1 hour before scheduled Zoom & YouTube Live sessions begin.</p>
              </div>
              <input
                type="checkbox"
                checked={notifyWebinars}
                onChange={(e) => setNotifyWebinars(e.target.checked)}
                className="w-4 h-4 accent-emerald-600 text-emerald-600 rounded shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-3.5 sm:gap-4 p-3.5 sm:p-4 rounded-2xl bg-slate-50 hover:bg-slate-100/70 cursor-pointer transition-colors">
              <div className="min-w-0">
                <p className="font-bold text-slate-800">Assignment Grading & Evaluations</p>
                <p className="text-slate-400 text-[11px] mt-0.5 leading-relaxed">Get notified when an instructor grades your capstone project or leaves feedback.</p>
              </div>
              <input
                type="checkbox"
                checked={notifyAssignments}
                onChange={(e) => setNotifyAssignments(e.target.checked)}
                className="w-4 h-4 accent-emerald-600 text-emerald-600 rounded shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-3.5 sm:gap-4 p-3.5 sm:p-4 rounded-2xl bg-slate-50 hover:bg-slate-100/70 cursor-pointer transition-colors">
              <div className="min-w-0">
                <p className="font-bold text-slate-800">Community Replies & Faculty Mentions</p>
                <p className="text-slate-400 text-[11px] mt-0.5 leading-relaxed">Receive notifications when peers reply to your forum topics or tag your name in study channels.</p>
              </div>
              <input
                type="checkbox"
                checked={notifyCommunity}
                onChange={(e) => setNotifyCommunity(e.target.checked)}
                className="w-4 h-4 accent-emerald-600 text-emerald-600 rounded shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-3.5 sm:gap-4 p-3.5 sm:p-4 rounded-2xl bg-slate-50 hover:bg-slate-100/70 cursor-pointer transition-colors">
              <div className="min-w-0">
                <p className="font-bold text-slate-800">Security & Sign-in Activity</p>
                <p className="text-slate-400 text-[11px] mt-0.5 leading-relaxed">Receive instant alerts when a login occurs from an unverified browser or new IP address.</p>
              </div>
              <input
                type="checkbox"
                checked={notifySecurity}
                onChange={(e) => setNotifySecurity(e.target.checked)}
                className="w-4 h-4 accent-emerald-600 text-emerald-600 rounded shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-3.5 sm:gap-4 p-3.5 sm:p-4 rounded-2xl bg-slate-50 hover:bg-slate-100/70 cursor-pointer transition-colors">
              <div className="min-w-0">
                <p className="font-bold text-slate-800">Course Launches & Promotional Offers</p>
                <p className="text-slate-400 text-[11px] mt-0.5 leading-relaxed">Stay up to date with new curriculum releases, discount coupons, and scholarship opportunities.</p>
              </div>
              <input
                type="checkbox"
                checked={notifyMarketing}
                onChange={(e) => setNotifyMarketing(e.target.checked)}
                className="w-4 h-4 accent-emerald-600 text-emerald-600 rounded shrink-0"
              />
            </label>
          </div>

          <div className="flex items-center justify-end pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={handleSaveNotifications}
              disabled={notifSaving}
              className="w-full sm:w-auto justify-center px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-200 flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
            >
              {notifSaving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{notifSaving ? 'Saving Preferences...' : 'Save Alert Preferences'}</span>
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 5: SECURITY & PASSWORDS                                              */}
      {/* ========================================================================= */}
      {activeTab === 'security' && (
        <form onSubmit={handleSavePassword} className="space-y-6">
          <div className="bg-white p-4 sm:p-8 rounded-2xl sm:rounded-3xl border border-slate-200 shadow-2xs space-y-5">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
              <Lock className="w-4 h-4 text-emerald-600 shrink-0" />
              <h3 className="font-bold text-slate-900 text-sm">Update Password & Security Credentials</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1 sm:col-span-2">
                <label className="font-bold text-slate-700">Current Password</label>
                <div className="relative">
                  <input
                    type={showCurrentPw ? 'text' : 'password'}
                    placeholder="Enter current password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full pl-3.5 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPw((p) => !p)}
                    aria-label={showCurrentPw ? 'Hide current password' : 'Show current password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showCurrentPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">New Password</label>
                <div className="relative">
                  <input
                    type={showNewPw ? 'text' : 'password'}
                    placeholder="Min 8 chars, letter, number & symbol"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full pl-3.5 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw((p) => !p)}
                    aria-label={showNewPw ? 'Hide new password' : 'Show new password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Confirm New Password</label>
                <div className="relative">
                  <input
                    type={showConfirmPw ? 'text' : 'password'}
                    placeholder="Re-enter new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full pl-3.5 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPw((p) => !p)}
                    aria-label={showConfirmPw ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showConfirmPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            {/* 2FA Toggle */}
            <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs font-bold text-slate-800">Two-Factor Authentication (2FA)</p>
                  {twoFactorEnabled && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">
                      {twoFactorMethod === 'totp' ? 'Authenticator App' : 'Email OTP'} • {backupCodesRemaining} backup codes left
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                  Protect your student account with an additional Email OTP or Authenticator App (TOTP) 6-digit code upon signing in.
                </p>
              </div>
              <button
                type="button"
                onClick={openTwoFactorModal}
                className={`w-full sm:w-auto px-3.5 py-2 sm:py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                  twoFactorEnabled
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                }`}
              >
                {twoFactorEnabled ? 'Enabled (Manage)' : 'Disabled (Enable 2FA)'}
              </button>
            </div>

            <div className="flex items-center justify-end pt-3 border-t border-slate-100">
              <button
                type="submit"
                disabled={passwordSaving}
                className="w-full sm:w-auto justify-center px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-200 flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
              >
                {passwordSaving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
                <span>{passwordSaving ? 'Updating Password...' : 'Update Password'}</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Document Inspector Modal */}
      {previewModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl sm:rounded-3xl max-w-xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] sm:max-h-[85vh]">
            <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between gap-3 bg-slate-50">
              <div className="min-w-0">
                <h3 className="font-bold text-slate-900 text-sm truncate">{previewModal.title}</h3>
                <p className="text-[11px] text-slate-500 mt-0.5 truncate">{previewModal.filename ? `File: ${previewModal.filename}` : 'Document preview'}</p>
              </div>
              <button
                onClick={() => setPreviewModal(null)}
                className="w-8 h-8 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-600 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto flex-1 flex flex-col items-center justify-center bg-slate-100/70">
              {previewModal.url && (previewModal.url.startsWith('data:image') || previewModal.url.startsWith('blob:') || previewModal.url.startsWith('/media/') || previewModal.url.includes('http')) ? (
                <img
                  src={previewModal.url}
                  alt={previewModal.title}
                  className="max-h-[420px] w-auto object-contain rounded-2xl shadow-sm border border-slate-200"
                />
              ) : (
                <div className="p-8 sm:p-12 text-center text-slate-400">
                  <FileText className="w-16 h-16 mx-auto mb-2 text-slate-300" />
                  <p className="text-xs font-bold text-slate-600 break-all">
                    {previewModal.filename ? `Document: ${previewModal.filename}` : 'Document File on record'}
                  </p>
                </div>
              )}
            </div>

            <div className="p-3.5 sm:p-4 border-t border-slate-100 flex items-center justify-end bg-white">
              <button
                onClick={() => setPreviewModal(null)}
                className="w-full sm:w-auto px-5 py-2 rounded-xl bg-slate-900 text-white font-bold text-xs cursor-pointer hover:bg-slate-800"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Two-Factor Authentication Setup / Disable Modal */}
      {twoFactorModalMode && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white rounded-2xl sm:rounded-3xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-gradient-to-br from-emerald-900 via-emerald-800 to-emerald-600 px-5 py-4 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm sm:text-base">
                    {twoFactorModalMode === 'disable'
                      ? 'Disable Two-Factor Authentication'
                      : generatedBackupCodes.length > 0
                      ? 'Save Your Backup Recovery Codes'
                      : 'Enable Two-Factor Authentication'}
                  </h3>
                  <p className="text-[11px] text-emerald-100/90">
                    {twoFactorModalMode === 'disable'
                      ? 'Confirm your password to turn off 2FA protection.'
                      : 'Add a second verification step when signing in.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTwoFactorModalMode(null)}
                aria-label="Close 2FA modal"
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4 text-xs">
              {setupError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                  {setupError}
                </div>
              )}

              {setupInfo && !setupError && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{setupInfo}</span>
                </div>
              )}

              {twoFactorModalMode === 'disable' ? (
                <form onSubmit={handleConfirmDisableTwoFactor} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="font-bold text-slate-700">Current Account Password</label>
                    <input
                      type="password"
                      required
                      value={disablePassword}
                      onChange={(e) => setDisablePassword(e.target.value)}
                      placeholder="Enter your password to confirm"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setTwoFactorModalMode(null)}
                      className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={setupLoading}
                      className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer disabled:opacity-50"
                    >
                      {setupLoading ? 'Disabling...' : 'Confirm Disable 2FA'}
                    </button>
                  </div>
                </form>
              ) : generatedBackupCodes.length > 0 ? (
                <div className="space-y-4">
                  <p className="text-slate-600 leading-relaxed">
                    Store these single-use backup codes in a safe place. You can use any code if you ever lose access to your email or authenticator app.
                  </p>
                  <div className="grid grid-cols-2 gap-2 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 font-mono font-bold text-slate-800 text-center">
                    {generatedBackupCodes.map((code) => (
                      <div key={code} className="py-1.5 px-2 rounded-lg bg-white border border-slate-200">
                        {code}
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(generatedBackupCodes.join('\n'));
                        showToast('Backup codes copied to clipboard!');
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Codes</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTwoFactorModalMode(null)}
                      className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Method Picker */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSetupMethod('email');
                        setSetupChallengeReady(false);
                        setSetupError('');
                        setSetupInfo('');
                      }}
                      className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                        setupMethod === 'email'
                          ? 'border-emerald-600 bg-emerald-50/70 text-emerald-950 ring-2 ring-emerald-500/20'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Mail className="w-4 h-4 text-emerald-600 mb-1.5" />
                      <p className="font-bold">Email OTP</p>
                      <p className="text-[10px] opacity-75">6-digit code via email</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSetupMethod('totp');
                        setSetupChallengeReady(false);
                        setSetupError('');
                        setSetupInfo('');
                      }}
                      className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                        setupMethod === 'totp'
                          ? 'border-emerald-600 bg-emerald-50/70 text-emerald-950 ring-2 ring-emerald-500/20'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Smartphone className="w-4 h-4 text-emerald-600 mb-1.5" />
                      <p className="font-bold">Authenticator App</p>
                      <p className="text-[10px] opacity-75">Google / MS Authenticator</p>
                    </button>
                  </div>

                  {!setupChallengeReady ? (
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setTwoFactorModalMode(null)}
                        className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={setupLoading}
                        onClick={() => handleStartTwoFactorSetup()}
                        className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>
                          {setupLoading
                            ? 'Preparing...'
                            : setupMethod === 'totp'
                            ? 'Generate Authenticator Key'
                            : 'Send Email Code'}
                        </span>
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleConfirmEnableTwoFactor} className="space-y-4">
                      {setupMethod === 'totp' && setupSecret && (
                        <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-slate-700">Authenticator Secret Key</span>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(setupSecret);
                                showToast('Secret key copied!');
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
                            >
                              <Copy className="w-3 h-3" />
                              <span>Copy Key</span>
                            </button>
                          </div>
                          <div className="p-2.5 rounded-xl bg-white border border-slate-200 font-mono text-xs font-bold text-slate-900 break-all select-all">
                            {setupSecret}
                          </div>
                          {setupOtpAuthUri && (
                            <p className="text-[10px] text-slate-400 break-all">
                              URI: {setupOtpAuthUri}
                            </p>
                          )}
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <label className="font-bold text-slate-700">Enter 6-Digit Verification Code</label>
                        <input
                          type="text"
                          inputMode="numeric"
                          required
                          maxLength={6}
                          value={setupCode}
                          onChange={(e) => setSetupCode(e.target.value.replace(/\D/g, ''))}
                          placeholder="000000"
                          className="w-full px-3.5 py-2.5 text-center font-mono text-base font-black tracking-widest bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
                        />
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => setTwoFactorModalMode(null)}
                          className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={setupLoading || setupCode.length !== 6}
                          className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50"
                        >
                          {setupLoading ? 'Verifying...' : 'Verify & Enable 2FA'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};