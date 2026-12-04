.class public Lcom/hlcam/app/CamChromeClient;
.super Landroid/webkit/WebChromeClient;

.field private final activity:Lcom/hlcam/app/MainActivity;

.method public constructor <init>(Lcom/hlcam/app/MainActivity;)V
    .locals 0

    invoke-direct {p0}, Landroid/webkit/WebChromeClient;-><init>()V
    iput-object p1, p0, Lcom/hlcam/app/CamChromeClient;->activity:Lcom/hlcam/app/MainActivity;
    return-void
.end method

.method public onPermissionRequest(Landroid/webkit/PermissionRequest;)V
    .locals 1

    iget-object v0, p0, Lcom/hlcam/app/CamChromeClient;->activity:Lcom/hlcam/app/MainActivity;
    invoke-virtual {v0, p1}, Lcom/hlcam/app/MainActivity;->handleWebPermission(Landroid/webkit/PermissionRequest;)V
    return-void
.end method
