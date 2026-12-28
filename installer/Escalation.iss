; Per-user installer: installs to %LOCALAPPDATA%\Programs\Escalation and never asks for admin rights.
; Built by GitHub Actions: ISCC /DAppVersion=x.y.z installer\Escalation.iss
; Save games live in %LOCALAPPDATA%\Escalation and are kept on update and uninstall.

#ifndef AppVersion
  #define AppVersion "0.0.0"
#endif

[Setup]
AppId={{C4A7E2D9-3B1F-4F6A-8E25-7D0B9A61E3C4}
AppName=Escalation
AppVersion={#AppVersion}
AppVerName=Escalation {#AppVersion}
AppPublisher=Ven-triloquist
AppPublisherURL=https://github.com/Ven-triloquist/escalation
DefaultDirName={localappdata}\Programs\Escalation
DefaultGroupName=Escalation
DisableProgramGroupPage=yes
DisableDirPage=yes
PrivilegesRequired=lowest
OutputDir=..\dist
OutputBaseFilename=Escalation-Setup-{#AppVersion}
Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
SetupIconFile=..\src\Escalation\Assets\escalation.ico
UninstallDisplayIcon={app}\Escalation.exe
UninstallDisplayName=Escalation
ArchitecturesAllowed=x64
ArchitecturesInstallIn64BitMode=x64
CloseApplications=force
RestartApplications=no

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"
Name: "dutch"; MessagesFile: "compiler:Languages\Dutch.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
Source: "..\publish\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[InstallDelete]
Type: filesandordirs; Name: "{app}\web"

[Icons]
Name: "{autoprograms}\Escalation"; Filename: "{app}\Escalation.exe"
Name: "{autodesktop}\Escalation"; Filename: "{app}\Escalation.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\Escalation.exe"; Description: "{cm:LaunchProgram,Escalation}"; Flags: nowait postinstall skipifsilent

[UninstallRun]
Filename: "{sys}\taskkill.exe"; Parameters: "/f /im Escalation.exe"; Flags: runhidden; RunOnceId: "StopEscalation"
