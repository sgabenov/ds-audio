Unicode true
ManifestDPIAware true
SetCompressor /SOLID lzma
RequestExecutionLevel user
Name "DS Audio"
Caption "DS Audio Setup"
OutFile "${OUTPUT}"
BrandingText " "
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "DS Audio"
VIAddVersionKey "CompanyName" "${PUBLISHER}"
VIAddVersionKey "FileDescription" "DS Audio Setup"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "DS Audio contributors"

!define UNINSTALL_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${IDENTIFIER}"
!define PROTOCOL_KEY "Software\Classes\ds-audio-desktop"
InstallDir "$LOCALAPPDATA\Programs\DSAudio"
InstallDirRegKey HKCU "${UNINSTALL_KEY}" "InstallLocation"

!include "MUI2.nsh"
!include "FileFunc.nsh"
!define MUI_ICON "${ASSETS}\app.ico"
!define MUI_UNICON "${ASSETS}\app.ico"
!define MUI_WELCOMEFINISHPAGE_BITMAP "${ASSETS}\wizard.bmp"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "${ASSETS}\header.bmp"
!define MUI_BGCOLOR "FFFFFF"
!define MUI_WELCOMEPAGE_TITLE "Welcome to$\r$\nDS Audio Setup"
!define MUI_WELCOMEPAGE_TEXT "Version ${VERSION}$\r$\n$\r$\nClick Next to continue."
!insertmacro MUI_PAGE_WELCOME
Page custom LocationPage LocationLeave
!define MUI_PAGE_HEADER_TEXT "Installing DS Audio"
!define MUI_PAGE_HEADER_SUBTEXT " "
!define MUI_PAGE_CUSTOMFUNCTION_SHOW StyleProgress
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_TITLE "DS Audio Setup$\r$\nComplete"
!define MUI_FINISHPAGE_TEXT "DS Audio has been installed."
!define MUI_FINISHPAGE_RUN "$INSTDIR\DS Audio.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Run DS Audio"
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Var Folder
Var Shortcut
Var CreateDesktop

Function .onInit
  StrCpy $CreateDesktop ${BST_CHECKED}
FunctionEnd

Function StyleProgress
  StrCpy $0 $mui.InstFilesPage.ProgressBar
  System::Call 'uxtheme::SetWindowTheme(p r0, w "", w "")'
  SendMessage $0 ${PBM_SETBARCOLOR} 0 0xA6B700
  SendMessage $0 ${PBM_SETBKCOLOR} 0 0xF1EAE2
FunctionEnd

Function LocationPage
  !insertmacro MUI_HEADER_TEXT "Choose Install Location" " "
  nsDialogs::Create 1018
  Pop $0
  ${If} $0 == error
    Abort
  ${EndIf}
  SendMessage $mui.Button.Next ${WM_SETTEXT} 0 "STR:Install"
  ${NSD_CreateLabel} 0 18u 100% 12u "Destination Folder"
  Pop $0
  ${NSD_CreateDirRequest} 0 33u 228u 14u "$INSTDIR"
  Pop $Folder
  ${NSD_CreateBrowseButton} 233u 32u 67u 16u "Browse..."
  Pop $0
  ${NSD_OnClick} $0 Browse
  ${NSD_CreateCheckbox} 0 61u 100% 12u "Create a desktop shortcut"
  Pop $Shortcut
  ${NSD_SetState} $Shortcut $CreateDesktop
  nsDialogs::Show
FunctionEnd

Function Browse
  Pop $0
  ${NSD_GetText} $Folder $1
  nsDialogs::SelectFolderDialog "Destination Folder" "$1"
  Pop $0
  ${If} $0 != error
    ${NSD_SetText} $Folder "$0"
  ${EndIf}
FunctionEnd

Function LocationLeave
  ${NSD_GetText} $Folder $0
  ${NSD_GetState} $Shortcut $CreateDesktop
  ; Accept absolute destinations only, including folders not created yet.
  ${GetRoot} "$0" $1
  StrLen $3 $1
  StrCpy $4 $0 1 $3
  ${If} $1 == ""
  ${OrIf} $4 != "\"
    Goto invalid
  ${EndIf}

  ; The NSIS GetFullPathName instruction also looks up the final component
  ; on disk. Use Win32 directly so a first install can create that folder.
  System::Call 'kernel32::GetFullPathNameW(w r0, i ${NSIS_MAX_STRLEN}, w .r2, p 0) i .r3'
  ${If} $3 == 0
  ${OrIf} $3 >= ${NSIS_MAX_STRLEN}
    Goto invalid
  ${EndIf}
  ${GetRoot} "$2" $1
  ${If} $1 == ""
  ${OrIf} $2 == "$1\"
  ${OrIf} $2 == "$1"
    Goto invalid
  ${EndIf}

  ClearErrors
  CreateDirectory "$2"
  IfErrors invalid
  StrCpy $INSTDIR "$2"
  Return

  invalid:
    MessageBox MB_ICONEXCLAMATION "Choose a valid destination folder where you can install DS Audio."
    Abort
FunctionEnd

!macro CheckRunning
  IfFileExists "$INSTDIR\DS Audio.exe" 0 ready
  retry:
    ClearErrors
    FileOpen $0 "$INSTDIR\DS Audio.exe" a
    IfErrors busy
    FileClose $0
    Goto ready
  busy:
    MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "Close DS Audio to continue." /SD IDCANCEL IDRETRY retry
    Abort
  ready:
!macroend

Section "DS Audio"
  !insertmacro CheckRunning
  ${IfNot} ${FileExists} "$INSTDIR\DS Audio.exe"
    ${If} ${FileExists} "$INSTDIR\Uninstall.exe"
    ${OrIf} ${FileExists} "$INSTDIR\icon.png"
    ${OrIf} ${FileExists} "$INSTDIR\tray.png"
    ${OrIf} ${FileExists} "$INSTDIR\DS Audio License.txt"
      MessageBox MB_ICONSTOP "Choose a different folder to avoid replacing existing files." /SD IDOK
      Abort
    ${EndIf}
  ${EndIf}
  ClearErrors
  SetOutPath "$INSTDIR"
  ${If} ${Errors}
    MessageBox MB_ICONSTOP "Cannot open the destination folder for installation." /SD IDOK
    Abort
  ${EndIf}
  File "${APP_DIR}\DS Audio.exe"
  File "${APP_DIR}\icon.png"
  File "${APP_DIR}\tray.png"
  File "/oname=DS Audio License.txt" "${APP_DIR}\LICENSE"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\DS Audio.lnk" "$INSTDIR\DS Audio.exe"
  ${If} $CreateDesktop == ${BST_CHECKED}
    CreateShortcut "$DESKTOP\DS Audio.lnk" "$INSTDIR\DS Audio.exe"
  ${EndIf}
  WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayName" "DS Audio"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "Publisher" "${PUBLISHER}"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayIcon" "$INSTDIR\DS Audio.exe"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNINSTALL_KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "${UNINSTALL_KEY}" "QuietUninstallString" '"$INSTDIR\Uninstall.exe" /S'
  WriteRegDWORD HKCU "${UNINSTALL_KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINSTALL_KEY}" "NoRepair" 1
  WriteRegStr HKCU "${PROTOCOL_KEY}" "" "URL:DS Audio"
  WriteRegStr HKCU "${PROTOCOL_KEY}" "URL Protocol" ""
  WriteRegStr HKCU "${PROTOCOL_KEY}\shell\open\command" "" '"$INSTDIR\DS Audio.exe" "%1"'
SectionEnd

Section "Uninstall"
  !insertmacro CheckRunning
  ReadRegStr $0 HKCU "${UNINSTALL_KEY}" "InstallLocation"
  ${If} $0 == "$INSTDIR"
    Delete "$SMPROGRAMS\DS Audio.lnk"
    Delete "$DESKTOP\DS Audio.lnk"
    DeleteRegKey HKCU "${UNINSTALL_KEY}"
  ${EndIf}
  ReadRegStr $0 HKCU "${PROTOCOL_KEY}\shell\open\command" ""
  ${If} $0 == '"$INSTDIR\DS Audio.exe" "%1"'
    DeleteRegKey HKCU "${PROTOCOL_KEY}"
  ${EndIf}
  Delete "$INSTDIR\DS Audio.exe"
  Delete "$INSTDIR\icon.png"
  Delete "$INSTDIR\tray.png"
  Delete "$INSTDIR\DS Audio License.txt"
  Delete "$INSTDIR\.mygo-files"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
SectionEnd
