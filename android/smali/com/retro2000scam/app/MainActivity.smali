.class public Lcom/retro2000scam/app/MainActivity;
.super Landroid/app/Activity;

.field private webView:Landroid/webkit/WebView;
.field private pendingPermReq:Landroid/webkit/PermissionRequest;
.field private imuTracker:Lcom/retro2000scam/app/ImuSensorTracker;

.method public constructor <init>()V
    .locals 0

    invoke-direct {p0}, Landroid/app/Activity;-><init>()V
    return-void
.end method

.method protected onCreate(Landroid/os/Bundle;)V
    .locals 4

    invoke-super {p0, p1}, Landroid/app/Activity;->onCreate(Landroid/os/Bundle;)V

    const/4 v0, 0x1
    invoke-virtual {p0, v0}, Lcom/retro2000scam/app/MainActivity;->requestWindowFeature(I)Z

    invoke-virtual {p0}, Lcom/retro2000scam/app/MainActivity;->getWindow()Landroid/view/Window;
    move-result-object v1
    if-eqz v1, :after_window

    const/16 v2, 0x80
    invoke-virtual {v1, v2}, Landroid/view/Window;->addFlags(I)V
    const v2, -0xf8f7f5
    invoke-virtual {v1, v2}, Landroid/view/Window;->setStatusBarColor(I)V
    invoke-virtual {v1, v2}, Landroid/view/Window;->setNavigationBarColor(I)V

    :after_window
    const-string v1, "android.permission.CAMERA"
    invoke-virtual {p0, v1}, Lcom/retro2000scam/app/MainActivity;->checkSelfPermission(Ljava/lang/String;)I
    move-result v2
    if-eqz v2, :init_webview

    new-array v2, v0, [Ljava/lang/String;
    const/4 v3, 0x0
    aput-object v1, v2, v3
    const/16 v1, 0x65
    invoke-virtual {p0, v2, v1}, Lcom/retro2000scam/app/MainActivity;->requestPermissions([Ljava/lang/String;I)V

    :init_webview
    new-instance v1, Landroid/webkit/WebView;
    invoke-direct {v1, p0}, Landroid/webkit/WebView;-><init>(Landroid/content/Context;)V
    iput-object v1, p0, Lcom/retro2000scam/app/MainActivity;->webView:Landroid/webkit/WebView;

    const v2, -0xf8f7f5
    invoke-virtual {v1, v2}, Landroid/webkit/WebView;->setBackgroundColor(I)V

    invoke-virtual {v1}, Landroid/webkit/WebView;->getSettings()Landroid/webkit/WebSettings;
    move-result-object v2
    invoke-virtual {v2, v0}, Landroid/webkit/WebSettings;->setJavaScriptEnabled(Z)V
    invoke-virtual {v2, v0}, Landroid/webkit/WebSettings;->setDomStorageEnabled(Z)V
    invoke-virtual {v2, v0}, Landroid/webkit/WebSettings;->setDatabaseEnabled(Z)V
    invoke-virtual {v2, v0}, Landroid/webkit/WebSettings;->setAllowFileAccess(Z)V
    invoke-virtual {v2, v0}, Landroid/webkit/WebSettings;->setAllowContentAccess(Z)V
    invoke-virtual {v2, v0}, Landroid/webkit/WebSettings;->setAllowFileAccessFromFileURLs(Z)V
    invoke-virtual {v2, v0}, Landroid/webkit/WebSettings;->setAllowUniversalAccessFromFileURLs(Z)V
    invoke-virtual {v2, v0}, Landroid/webkit/WebSettings;->setUseWideViewPort(Z)V
    invoke-virtual {v2, v0}, Landroid/webkit/WebSettings;->setLoadWithOverviewMode(Z)V
    const/4 v3, 0x0
    invoke-virtual {v2, v3}, Landroid/webkit/WebSettings;->setMediaPlaybackRequiresUserGesture(Z)V

    new-instance v3, Lcom/retro2000scam/app/ImuSensorTracker;
    invoke-direct {v3, p0}, Lcom/retro2000scam/app/ImuSensorTracker;-><init>(Landroid/content/Context;)V
    iput-object v3, p0, Lcom/retro2000scam/app/MainActivity;->imuTracker:Lcom/retro2000scam/app/ImuSensorTracker;

    new-instance v2, Lcom/retro2000scam/app/AndroidBridge;
    invoke-direct {v2, p0, v3}, Lcom/retro2000scam/app/AndroidBridge;-><init>(Landroid/content/Context;Lcom/retro2000scam/app/ImuSensorTracker;)V
    const-string v3, "AndroidBridge"
    invoke-virtual {v1, v2, v3}, Landroid/webkit/WebView;->addJavascriptInterface(Ljava/lang/Object;Ljava/lang/String;)V

    new-instance v2, Lcom/retro2000scam/app/CamChromeClient;
    invoke-direct {v2, p0}, Lcom/retro2000scam/app/CamChromeClient;-><init>(Lcom/retro2000scam/app/MainActivity;)V
    invoke-virtual {v1, v2}, Landroid/webkit/WebView;->setWebChromeClient(Landroid/webkit/WebChromeClient;)V

    new-instance v2, Landroid/webkit/WebViewClient;
    invoke-direct {v2}, Landroid/webkit/WebViewClient;-><init>()V
    invoke-virtual {v1, v2}, Landroid/webkit/WebView;->setWebViewClient(Landroid/webkit/WebViewClient;)V

    invoke-virtual {p0, v1}, Lcom/retro2000scam/app/MainActivity;->setContentView(Landroid/view/View;)V

    const-string v2, "file:///android_asset/www/index.html"
    invoke-virtual {v1, v2}, Landroid/webkit/WebView;->loadUrl(Ljava/lang/String;)V

    return-void
.end method

.method public handleWebPermission(Landroid/webkit/PermissionRequest;)V
    .locals 3

    if-eqz p1, :done

    const-string v0, "android.permission.CAMERA"
    invoke-virtual {p0, v0}, Lcom/retro2000scam/app/MainActivity;->checkSelfPermission(Ljava/lang/String;)I
    move-result v1
    if-nez v1, :ask_perm

    invoke-virtual {p1}, Landroid/webkit/PermissionRequest;->getResources()[Ljava/lang/String;
    move-result-object v0
    invoke-virtual {p1, v0}, Landroid/webkit/PermissionRequest;->grant([Ljava/lang/String;)V
    return-void

    :ask_perm
    iput-object p1, p0, Lcom/retro2000scam/app/MainActivity;->pendingPermReq:Landroid/webkit/PermissionRequest;
    const/4 v1, 0x1
    new-array v1, v1, [Ljava/lang/String;
    const/4 v2, 0x0
    aput-object v0, v1, v2
    const/16 v0, 0x66
    invoke-virtual {p0, v1, v0}, Lcom/retro2000scam/app/MainActivity;->requestPermissions([Ljava/lang/String;I)V

    :done
    return-void
.end method

.method public onRequestPermissionsResult(I[Ljava/lang/String;[I)V
    .locals 2

    invoke-super {p0, p1, p2, p3}, Landroid/app/Activity;->onRequestPermissionsResult(I[Ljava/lang/String;[I)V

    iget-object v0, p0, Lcom/retro2000scam/app/MainActivity;->pendingPermReq:Landroid/webkit/PermissionRequest;
    if-eqz v0, :done

    const/4 v1, 0x0
    iput-object v1, p0, Lcom/retro2000scam/app/MainActivity;->pendingPermReq:Landroid/webkit/PermissionRequest;

    array-length v1, p3
    if-lez v1, :deny

    const/4 v1, 0x0
    aget v1, p3, v1
    if-nez v1, :deny

    invoke-virtual {v0}, Landroid/webkit/PermissionRequest;->getResources()[Ljava/lang/String;
    move-result-object v1
    invoke-virtual {v0, v1}, Landroid/webkit/PermissionRequest;->grant([Ljava/lang/String;)V
    return-void

    :deny
    invoke-virtual {v0}, Landroid/webkit/PermissionRequest;->deny()V

    :done
    return-void
.end method

.method protected onResume()V
    .locals 1

    invoke-super {p0}, Landroid/app/Activity;->onResume()V
    iget-object v0, p0, Lcom/retro2000scam/app/MainActivity;->imuTracker:Lcom/retro2000scam/app/ImuSensorTracker;
    if-eqz v0, :resume_wv
    invoke-virtual {v0}, Lcom/retro2000scam/app/ImuSensorTracker;->start()V

    :resume_wv
    iget-object v0, p0, Lcom/retro2000scam/app/MainActivity;->webView:Landroid/webkit/WebView;
    if-eqz v0, :done
    invoke-virtual {v0}, Landroid/webkit/WebView;->onResume()V

    :done
    return-void
.end method

.method protected onPause()V
    .locals 1

    iget-object v0, p0, Lcom/retro2000scam/app/MainActivity;->imuTracker:Lcom/retro2000scam/app/ImuSensorTracker;
    if-eqz v0, :pause_wv
    invoke-virtual {v0}, Lcom/retro2000scam/app/ImuSensorTracker;->stop()V

    :pause_wv
    iget-object v0, p0, Lcom/retro2000scam/app/MainActivity;->webView:Landroid/webkit/WebView;
    if-eqz v0, :after_wv
    invoke-virtual {v0}, Landroid/webkit/WebView;->onPause()V

    :after_wv
    invoke-super {p0}, Landroid/app/Activity;->onPause()V
    return-void
.end method

.method public onBackPressed()V
    .locals 2

    iget-object v0, p0, Lcom/retro2000scam/app/MainActivity;->webView:Landroid/webkit/WebView;
    if-eqz v0, :super_back

    invoke-virtual {v0}, Landroid/webkit/WebView;->canGoBack()Z
    move-result v1
    if-eqz v1, :super_back

    invoke-virtual {v0}, Landroid/webkit/WebView;->goBack()V
    return-void

    :super_back
    invoke-super {p0}, Landroid/app/Activity;->onBackPressed()V
    return-void
.end method
