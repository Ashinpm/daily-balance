import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SettingsScreen, type SettingsScreenProps } from './SettingsScreen';
import { DEFAULT_SETTINGS, type AppSettings } from '../types';

function makeProps(overrides: Partial<SettingsScreenProps> = {}): SettingsScreenProps {
  const settings: AppSettings = structuredClone(DEFAULT_SETTINGS);
  return {
    settings,
    onUpdateSettings: vi.fn().mockResolvedValue(undefined),
    onExportData: vi.fn().mockResolvedValue('{"schemaVersion":1,"dailyLogs":[]}'),
    onImportData: vi.fn().mockResolvedValue({
      logsImported: 3,
      messagesImported: 1,
      settingsUpdated: true,
      apiKeyIncluded: false,
    }),
    onClearSampleData: vi.fn().mockResolvedValue(undefined),
    onLoadSampleData: vi.fn().mockResolvedValue(undefined),
    onClearAllData: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe('SettingsScreen', () => {
  it('switches between Pure Black AMOLED and Clean White themes immediately', () => {
    const props = makeProps();
    render(<SettingsScreen {...props} />);

    const amoledBtn = screen.getByRole('button', { name: /Pure Black AMOLED/i });
    const lightBtn = screen.getByRole('button', { name: /Clean White/i });

    expect(amoledBtn).toHaveAttribute('aria-pressed', 'true');
    expect(lightBtn).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(lightBtn);
    expect(props.onUpdateSettings).toHaveBeenCalledWith({ theme: 'light' });
  });

  it('switches accent color and toggles live ambient effects', () => {
    const props = makeProps();
    render(<SettingsScreen {...props} />);

    const violetBtn = screen.getByRole('button', { name: 'Accent Violet' });
    expect(violetBtn).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(violetBtn);
    expect(props.onUpdateSettings).toHaveBeenCalledWith({ accentColor: 'violet' });

    const ambientSwitch = screen.getByRole('switch', { name: /Live ambient effects/i });
    expect(ambientSwitch).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(ambientSwitch);
    expect(props.onUpdateSettings).toHaveBeenCalledWith({ ambientEffects: false });
  });

  it('updates daily goals via modern NumberStepper buttons and direct numeric input', () => {
    const props = makeProps();
    render(<SettingsScreen {...props} />);

    fireEvent.click(screen.getByRole('button', { name: 'Increase Sleep target' }));
    expect(props.onUpdateSettings).toHaveBeenCalledWith({
      goals: { ...props.settings.goals, sleepHours: 8 },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Decrease Sleep target' }));
    expect(props.onUpdateSettings).toHaveBeenCalledWith({
      goals: { ...props.settings.goals, sleepHours: 7 },
    });

    const calorieInput = screen.getByLabelText('Calorie target');
    fireEvent.change(calorieInput, { target: { value: '2200' } });
    expect(props.onUpdateSettings).toHaveBeenCalledWith({
      goals: { ...props.settings.goals, calorieTarget: 2200 },
    });
  });

  it('shows API key privacy note, toggles visibility, and saves key & model presets', async () => {
    const props = makeProps({
      settings: {
        ...structuredClone(DEFAULT_SETTINGS),
        geminiApiKey: 'test-key-value-123',
      },
    });
    render(<SettingsScreen {...props} />);

    expect(
      screen.getByText(/Your key is stored only in IndexedDB on this device/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/simple rule-based suggestions are used automatically/i)
    ).toBeInTheDocument();

    const keyInput = screen.getByLabelText('Gemini API key');
    expect(keyInput).toHaveAttribute('type', 'password');

    fireEvent.click(screen.getByRole('button', { name: 'Show API key' }));
    expect(keyInput).toHaveAttribute('type', 'text');

    fireEvent.click(screen.getByRole('button', { name: 'Hide API key' }));
    expect(keyInput).toHaveAttribute('type', 'password');

    fireEvent.change(keyInput, { target: { value: 'updated-key-456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save key' }));

    await waitFor(() => {
      expect(props.onUpdateSettings).toHaveBeenCalledWith({
        geminiApiKey: 'updated-key-456',
      });
    });

    fireEvent.click(screen.getByRole('button', { name: 'gemini-2.5-pro' }));
    await waitFor(() => {
      expect(props.onUpdateSettings).toHaveBeenCalledWith({
        geminiModel: 'gemini-2.5-pro',
      });
    });
  });

  it('displays honest notice about reminders not firing when app is closed', async () => {
    const props = makeProps({
      notificationPermission: 'default',
      onRequestNotificationPermission: vi.fn().mockResolvedValue(undefined),
    });
    render(<SettingsScreen {...props} />);

    expect(
      screen.getByText(/What won't work when the app is closed/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/only fire while the app is open/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/True push notifications when the app is closed require a server/i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Allow notifications' }));
    await waitFor(() => {
      expect(props.onRequestNotificationPermission).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('button', { name: 'Allow notifications' })).toBeEnabled();
    });
  });

  it('defaults export API key checkbox to OFF and warns when checked', async () => {
    const props = makeProps();
    render(<SettingsScreen {...props} />);

    const checkbox = screen.getByRole('checkbox', {
      name: /Include Gemini API key in export/i,
    });
    expect(checkbox).not.toBeChecked();

    fireEvent.click(screen.getByRole('button', { name: 'Export JSON' }));
    await waitFor(() => {
      expect(props.onExportData).toHaveBeenCalledWith({ includeApiKey: false });
    });

    fireEvent.click(checkbox);
    expect(checkbox).toBeChecked();
    expect(
      screen.getByText(/plain-text Gemini API key/i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Export JSON' }));
    await waitFor(() => {
      expect(props.onExportData).toHaveBeenCalledWith({ includeApiKey: true });
    });
  });

  it('uses two-step confirmation for clearing sample data and preserves settings note', async () => {
    const props = makeProps({
      settings: {
        ...structuredClone(DEFAULT_SETTINGS),
        sampleDataActive: true,
      },
    });
    render(<SettingsScreen {...props} />);

    expect(screen.getByText(/21-day sample data loaded/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Clear sample data' }));
    expect(props.onClearSampleData).not.toHaveBeenCalled();

    expect(
      screen.getByText(/Your theme, goals, reminders, and API key will be kept/i)
    ).toBeInTheDocument();

    // Cancel first
    fireEvent.click(screen.getByRole('button', { name: 'Keep sample data' }));
    expect(props.onClearSampleData).not.toHaveBeenCalled();

    // Trigger and confirm
    fireEvent.click(screen.getByRole('button', { name: 'Clear sample data' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm clear' }));
    await waitFor(() => {
      expect(props.onClearSampleData).toHaveBeenCalledTimes(1);
    });
  });

  it('uses inline confirmation for clear all local data and renders scoreExplanationSlot', async () => {
    const props = makeProps({
      scoreExplanationSlot: <div>Custom Stage 2 score formula</div>,
    });
    render(<SettingsScreen {...props} />);

    expect(screen.getByText('Custom Stage 2 score formula')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Clear all local data' }));
    expect(props.onClearAllData).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Delete everything' }));
    await waitFor(() => {
      expect(props.onClearAllData).toHaveBeenCalledTimes(1);
    });
  });
});
