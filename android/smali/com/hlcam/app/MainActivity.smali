.class public Lcom/hlcam/app/MainActivity;
.super Landroid/app/Activity;

.field private webView:Landroid/webkit/WebView;
.field private pendingPermReq:Landroid/webkit/PermissionRequest;
.field private imuTracker:Lcom/hlcam/app/HorizonImuTracker;

.method public constructor <init>()V
    .locals 0

    invoke-direct {p0}, Landroid/app/Activity;-><init>()V
    return-void
.end method

.method protected onCreate(Landroid/os/Bundle;)V
    .locals 5

    invoke-super {p0, p1}, Landroid/app/Activity;->onCreate(Landroid/os/Bundle;)V

    const/4 v0, 0x1
    invoke-virtual {p0, v0}, Landroid/app/Activity;->requestWindowFeature(I)Z

    invoke-virtual {p0}, Landroid/app/Activity;->getWindow()Landroid/view/Window;
    move-result-object v1
    if-eqz v1, :check_perms

    const/16 v2, 0x80
    invoke-virtual {v1, v2}, Landroid/view/Window;->addFlags(I)V
    const v2, -0xf1eaed    # #FF0E1513 Material You Surface Lowest
    invoke-virtual {v1, v2}, Landroid/view/Window;->setStatusBarColor(I)V
    invoke-virtual {v1, v2}, Landroid/view/Window;->setNavigationBarColor(I)V

    :check_perms
    const-string v1, "android.permission.CAMERA"
    invoke-virtual {p0, v1}, Landroid/app/Activity;->checkSelfPermission(Ljava/lang/String;)I
    move-result v2
    const-string v3, "android.permission.RECORD_AUDIO"
    invoke-virtual {p0, v3}, Landroid/app/Activity;->checkSelfPermission(Ljava/lang/String;)I
    move-result v4

    if-nez v2, :req_both
    if-eqz v4, :init_webview

    :req_both
    const/4 v2, 0x2
    new-array v2, v2, [Ljava/lang/String;
    const/4 v4, 0x0
    aput-object v1, v2, v4
    aput-object v3, v2, v0
    const/16 v1, 0x65
    invoke-virtual {p0, v2, v1}, Landroid/app/Activity;->requestPermissions([Ljava/lang/String;I)V

    :init_webview
    new-instance v1, Landroid/webkit/WebView;
    invoke-direct {v1, p0}, Landroid/webkit/WebView;-><init>(Landroid/content/Context;)V
    iput-object v1, p0, Lcom/hlcam/app/MainActivity;->webView:Landroid/webkit/WebView;

    const v2, -0xf1eaed
    invoke-virtual {v1, v2}, Landroid/webkit/WebView;->setBackgroundColor(I)V
    const/4 v2, 0x2
    const/4 v3, 0x0
    invoke-virtual {v1, v2, v3}, Landroid/view/View;->setLayerType(ILandroid/graphics/Paint;)V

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

    new-instance v3, Lcom/hlcam/app/HorizonImuTracker;
    invoke-direct {v3, p0}, Lcom/hlcam/app/HorizonImuTracker;-><init>(Landroid/content/Context;)V
    iput-object v3, p0, Lcom/hlcam/app/MainActivity;->imuTracker:Lcom/hlcam/app/HorizonImuTracker;

    new-instance v2, Lcom/hlcam/app/AndroidBridge;
    invoke-direct {v2, p0, v3}, Lcom/hlcam/app/AndroidBridge;-><init>(Lcom/hlcam/app/MainActivity;Lcom/hlcam/app/HorizonImuTracker;)V
    const-string v3, "HLNative"
    invoke-virtual {v1, v2, v3}, Landroid/webkit/WebView;->addJavascriptInterface(Ljava/lang/Object;Ljava/lang/String;)V

    new-instance v2, Lcom/hlcam/app/CamChromeClient;
    invoke-direct {v2, p0}, Lcom/hlcam/app/CamChromeClient;-><init>(Lcom/hlcam/app/MainActivity;)V
    invoke-virtual {v1, v2}, Landroid/webkit/WebView;->setWebChromeClient(Landroid/webkit/WebChromeClient;)V

    new-instance v2, Landroid/webkit/WebViewClient;
    invoke-direct {v2}, Landroid/webkit/WebViewClient;-><init>()V
    invoke-virtual {v1, v2}, Landroid/webkit/WebView;->setWebViewClient(Landroid/webkit/WebViewClient;)V

    invoke-virtual {p0, v1}, Landroid/app/Activity;->setContentView(Landroid/view/View;)V

    const-string v2, "file:///android_asset/www/index.html"
    invoke-virtual {v1, v2}, Landroid/webkit/WebView;->loadUrl(Ljava/lang/String;)V

    return-void
.end method

.method public handleWebPermission(Landroid/webkit/PermissionRequest;)V
    .locals 3

    if-eqz p1, :done

    const-string v0, "android.permission.CAMERA"
    invoke-virtual {p0, v0}, Landroid/app/Activity;->checkSelfPermission(Ljava/lang/String;)I
    move-result v1
    if-nez v1, :defer_req

    :try_grant
    invoke-virtual {p1}, Landroid/webkit/PermissionRequest;->getResources()[Ljava/lang/String;
    move-result-object v0
    invoke-virtual {p1, v0}, Landroid/webkit/PermissionRequest;->grant([Ljava/lang/String;)V
    :end_grant
    .catch Ljava/lang/Throwable; {:try_grant .. :end_grant} :done
    return-void

    :defer_req
    iput-object p1, p0, Lcom/hlcam/app/MainActivity;->pendingPermReq:Landroid/webkit/PermissionRequest;
    const/4 v1, 0x1
    new-array v1, v1, [Ljava/lang/String;
    const/4 v2, 0x0
    aput-object v0, v1, v2
    const/16 v0, 0x65
    invoke-virtual {p0, v1, v0}, Landroid/app/Activity;->requestPermissions([Ljava/lang/String;I)V

    :done
    return-void
.end method

.method public onRequestPermissionsResult(I[Ljava/lang/String;[I)V
    .locals 1

    invoke-super {p0, p1, p2, p3}, Landroid/app/Activity;->onRequestPermissionsResult(I[Ljava/lang/String;[I)V

    const/16 v0, 0x65
    if-ne p1, v0, :done

    iget-object v0, p0, Lcom/hlcam/app/MainActivity;->pendingPermReq:Landroid/webkit/PermissionRequest;
    if-eqz v0, :reload_cam

    :try_pending
    invoke-virtual {v0}, Landroid/webkit/PermissionRequest;->getResources()[Ljava/lang/String;
    move-result-object p2
    invoke-virtual {v0, p2}, Landroid/webkit/PermissionRequest;->grant([Ljava/lang/String;)V
    :end_pending
    .catch Ljava/lang/Throwable; {:try_pending .. :end_pending} :clear_pending

    :clear_pending
    const/4 v0, 0x0
    iput-object v0, p0, Lcom/hlcam/app/MainActivity;->pendingPermReq:Landroid/webkit/PermissionRequest;
    return-void

    :reload_cam
    iget-object v0, p0, Lcom/hlcam/app/MainActivity;->webView:Landroid/webkit/WebView;
    if-eqz v0, :done
    invoke-virtual {v0}, Landroid/webkit/WebView;->reload()V

    :done
    return-void
.end method

.method public triggerHaptic()V
    .locals 2

    iget-object v0, p0, Lcom/hlcam/app/MainActivity;->webView:Landroid/webkit/WebView;
    if-eqz v0, :done
    new-instance v1, Lcom/hlcam/app/HapticRunnable;
    invoke-direct {v1, v0}, Lcom/hlcam/app/HapticRunnable;-><init>(Landroid/view/View;)V
    invoke-virtual {v0, v1}, Landroid/view/View;->post(Ljava/lang/Runnable;)Z

    :done
    return-void
.end method

.method protected onResume()V
    .locals 3

    invoke-super {p0}, Landroid/app/Activity;->onResume()V

    iget-object v0, p0, Lcom/hlcam/app/MainActivity;->imuTracker:Lcom/hlcam/app/HorizonImuTracker;
    if-eqz v0, :resume_web
    invoke-virtual {v0}, Lcom/hlcam/app/HorizonImuTracker;->start()V

    :resume_web
    iget-object v0, p0, Lcom/hlcam/app/MainActivity;->webView:Landroid/webkit/WebView;
    if-eqz v0, :done
    invoke-virtual {v0}, Landroid/webkit/WebView;->onResume()V
    const-string v1, "window.__hlcamOnResume && window.__hlcamOnResume();"
    const/4 v2, 0x0
    invoke-virtual {v0, v1, v2}, Landroid/webkit/WebView;->evaluateJavascript(Ljava/lang/String;Landroid/webkit/ValueCallback;)V

    :done
    return-void
.end method

.method protected onPause()V
    .locals 1

    iget-object v0, p0, Lcom/hlcam/app/MainActivity;->imuTracker:Lcom/hlcam/app/HorizonImuTracker;
    if-eqz v0, :pause_web
    invoke-virtual {v0}, Lcom/hlcam/app/HorizonImuTracker;->stop()V

    :pause_web
    iget-object v0, p0, Lcom/hlcam/app/MainActivity;->webView:Landroid/webkit/WebView;
    if-eqz v0, :after_web
    invoke-virtual {v0}, Landroid/webkit/WebView;->onPause()V

    :after_web
    invoke-super {p0}, Landroid/app/Activity;->onPause()V
    return-void
.end method

.method public onBackPressed()V
    .locals 3

    iget-object v0, p0, Lcom/hlcam/app/MainActivity;->webView:Landroid/webkit/WebView;
    if-eqz v0, :super_back
    const-string v1, "(function(){return !!(window.__hlcamBack && window.__hlcamBack());})()"
    new-instance v2, Lcom/hlcam/app/BackCallback;
    invoke-direct {v2, p0}, Lcom/hlcam/app/BackCallback;-><init>(Lcom/hlcam/app/MainActivity;)V
    invoke-virtual {v0, v1, v2}, Landroid/webkit/WebView;->evaluateJavascript(Ljava/lang/String;Landroid/webkit/ValueCallback;)V
    return-void

    :super_back
    invoke-super {p0}, Landroid/app/Activity;->onBackPressed()V
    return-void
.end method

.method public performSuperBack()V
    .locals 0

    invoke-super {p0}, Landroid/app/Activity;->onBackPressed()V
    return-void
.end method

.method protected onDestroy()V
    .locals 1

    iget-object v0, p0, Lcom/hlcam/app/MainActivity;->imuTracker:Lcom/hlcam/app/HorizonImuTracker;
    if-eqz v0, :destroy_web
    invoke-virtual {v0}, Lcom/hlcam/app/HorizonImuTracker;->stop()V

    :destroy_web
    iget-object v0, p0, Lcom/hlcam/app/MainActivity;->webView:Landroid/webkit/WebView;
    if-eqz v0, :after_destroy
    invoke-virtual {v0}, Landroid/webkit/WebView;->destroy()V

    :after_destroy
    invoke-super {p0}, Landroid/app/Activity;->onDestroy()V
    return-void
.end method
