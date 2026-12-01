.class public Lcom/retro2000scam/app/CamChromeClient;
.super Landroid/webkit/WebChromeClient;

.field private final activity:Lcom/retro2000scam/app/MainActivity;

.method public constructor <init>(Lcom/retro2000scam/app/MainActivity;)V
    .locals 0

    invoke-direct {p0}, Landroid/webkit/WebChromeClient;-><init>()V
    iput-object p1, p0, Lcom/retro2000scam/app/CamChromeClient;->activity:Lcom/retro2000scam/app/MainActivity;
    return-void
.end method

.method public onPermissionRequest(Landroid/webkit/PermissionRequest;)V
    .locals 1

    iget-object v0, p0, Lcom/retro2000scam/app/CamChromeClient;->activity:Lcom/retro2000scam/app/MainActivity;
    invoke-virtual {v0, p1}, Lcom/retro2000scam/app/MainActivity;->handleWebPermission(Landroid/webkit/PermissionRequest;)V
    return-void
.end method
