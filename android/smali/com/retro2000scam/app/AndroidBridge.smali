.class public Lcom/retro2000scam/app/AndroidBridge;
.super Ljava/lang/Object;

.field private final ctx:Landroid/content/Context;
.field private final imu:Lcom/retro2000scam/app/ImuSensorTracker;

.method public constructor <init>(Landroid/content/Context;Lcom/retro2000scam/app/ImuSensorTracker;)V
    .locals 0

    invoke-direct {p0}, Ljava/lang/Object;-><init>()V
    iput-object p1, p0, Lcom/retro2000scam/app/AndroidBridge;->ctx:Landroid/content/Context;
    iput-object p2, p0, Lcom/retro2000scam/app/AndroidBridge;->imu:Lcom/retro2000scam/app/ImuSensorTracker;
    return-void
.end method

.method public hasImu()Z
    .locals 1
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    iget-object v0, p0, Lcom/retro2000scam/app/AndroidBridge;->imu:Lcom/retro2000scam/app/ImuSensorTracker;
    if-eqz v0, :no_imu
    iget-boolean v0, v0, Lcom/retro2000scam/app/ImuSensorTracker;->hasData:Z
    return v0
    :no_imu
    const/4 v0, 0x0
    return v0
.end method

.method public getGravX()F
    .locals 1
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    iget-object v0, p0, Lcom/retro2000scam/app/AndroidBridge;->imu:Lcom/retro2000scam/app/ImuSensorTracker;
    iget v0, v0, Lcom/retro2000scam/app/ImuSensorTracker;->gx:F
    return v0
.end method

.method public getGravY()F
    .locals 1
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    iget-object v0, p0, Lcom/retro2000scam/app/AndroidBridge;->imu:Lcom/retro2000scam/app/ImuSensorTracker;
    iget v0, v0, Lcom/retro2000scam/app/ImuSensorTracker;->gy:F
    return v0
.end method

.method public getGravZ()F
    .locals 1
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    iget-object v0, p0, Lcom/retro2000scam/app/AndroidBridge;->imu:Lcom/retro2000scam/app/ImuSensorTracker;
    iget v0, v0, Lcom/retro2000scam/app/ImuSensorTracker;->gz:F
    return v0
.end method

.method public getGyroX()F
    .locals 1
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    iget-object v0, p0, Lcom/retro2000scam/app/AndroidBridge;->imu:Lcom/retro2000scam/app/ImuSensorTracker;
    iget v0, v0, Lcom/retro2000scam/app/ImuSensorTracker;->wx:F
    return v0
.end method

.method public getGyroY()F
    .locals 1
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    iget-object v0, p0, Lcom/retro2000scam/app/AndroidBridge;->imu:Lcom/retro2000scam/app/ImuSensorTracker;
    iget v0, v0, Lcom/retro2000scam/app/ImuSensorTracker;->wy:F
    return v0
.end method

.method public getGyroZ()F
    .locals 1
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    iget-object v0, p0, Lcom/retro2000scam/app/AndroidBridge;->imu:Lcom/retro2000scam/app/ImuSensorTracker;
    iget v0, v0, Lcom/retro2000scam/app/ImuSensorTracker;->wz:F
    return v0
.end method

.method public vibrate(I)V
    .locals 4
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    :try_start
    iget-object v0, p0, Lcom/retro2000scam/app/AndroidBridge;->ctx:Landroid/content/Context;
    const-string v1, "vibrator"
    invoke-virtual {v0, v1}, Landroid/content/Context;->getSystemService(Ljava/lang/String;)Ljava/lang/Object;
    move-result-object v0
    if-eqz v0, :done

    check-cast v0, Landroid/os/Vibrator;
    int-to-long v2, p1
    invoke-virtual {v0, v2, v3}, Landroid/os/Vibrator;->vibrate(J)V
    :try_end
    .catch Ljava/lang/Throwable; {:try_start .. :try_end} :done

    :done
    return-void
.end method

.method public toast(Ljava/lang/String;)V
    .locals 3
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    invoke-static {}, Landroid/os/Looper;->getMainLooper()Landroid/os/Looper;
    move-result-object v0
    new-instance v1, Landroid/os/Handler;
    invoke-direct {v1, v0}, Landroid/os/Handler;-><init>(Landroid/os/Looper;)V
    new-instance v2, Lcom/retro2000scam/app/AndroidBridge$ToastTask;
    iget-object v0, p0, Lcom/retro2000scam/app/AndroidBridge;->ctx:Landroid/content/Context;
    invoke-direct {v2, v0, p1}, Lcom/retro2000scam/app/AndroidBridge$ToastTask;-><init>(Landroid/content/Context;Ljava/lang/String;)V
    invoke-virtual {v1, v2}, Landroid/os/Handler;->post(Ljava/lang/Runnable;)Z
    return-void
.end method

.method public savePhoto(Ljava/lang/String;Ljava/lang/String;)Z
    .locals 6
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    const/4 v0, 0x0

    :try_start
    invoke-static {p2, v0}, Landroid/util/Base64;->decode(Ljava/lang/String;I)[B
    move-result-object v1

    new-instance v2, Landroid/content/ContentValues;
    invoke-direct {v2}, Landroid/content/ContentValues;-><init>()V

    const-string v3, "_display_name"
    invoke-virtual {v2, v3, p1}, Landroid/content/ContentValues;->put(Ljava/lang/String;Ljava/lang/String;)V

    const-string v3, "mime_type"
    const-string v4, "image/jpeg"
    invoke-virtual {v2, v3, v4}, Landroid/content/ContentValues;->put(Ljava/lang/String;Ljava/lang/String;)V

    sget v3, Landroid/os/Build$VERSION;->SDK_INT:I
    const/16 v4, 0x1d
    if-lt v3, v4, :insert_media

    const-string v3, "relative_path"
    const-string v4, "DCIM/2000sCam"
    invoke-virtual {v2, v3, v4}, Landroid/content/ContentValues;->put(Ljava/lang/String;Ljava/lang/String;)V

    :insert_media
    iget-object v3, p0, Lcom/retro2000scam/app/AndroidBridge;->ctx:Landroid/content/Context;
    invoke-virtual {v3}, Landroid/content/Context;->getContentResolver()Landroid/content/ContentResolver;
    move-result-object v3

    sget-object v4, Landroid/provider/MediaStore$Images$Media;->EXTERNAL_CONTENT_URI:Landroid/net/Uri;
    invoke-virtual {v3, v4, v2}, Landroid/content/ContentResolver;->insert(Landroid/net/Uri;Landroid/content/ContentValues;)Landroid/net/Uri;
    move-result-object v4
    if-eqz v4, :fail

    invoke-virtual {v3, v4}, Landroid/content/ContentResolver;->openOutputStream(Landroid/net/Uri;)Ljava/io/OutputStream;
    move-result-object v5
    if-eqz v5, :fail

    invoke-virtual {v5, v1}, Ljava/io/OutputStream;->write([B)V
    invoke-virtual {v5}, Ljava/io/OutputStream;->flush()V
    invoke-virtual {v5}, Ljava/io/OutputStream;->close()V

    const/4 v0, 0x1
    return v0
    :try_end
    .catch Ljava/lang/Throwable; {:try_start .. :try_end} :fail

    :fail
    return v0
.end method

.method public saveVideo(Ljava/lang/String;Ljava/lang/String;Ljava/lang/String;)Z
    .locals 6
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation

    const/4 v0, 0x0

    :try_start
    invoke-static {p2, v0}, Landroid/util/Base64;->decode(Ljava/lang/String;I)[B
    move-result-object v1

    new-instance v2, Landroid/content/ContentValues;
    invoke-direct {v2}, Landroid/content/ContentValues;-><init>()V

    const-string v3, "_display_name"
    invoke-virtual {v2, v3, p1}, Landroid/content/ContentValues;->put(Ljava/lang/String;Ljava/lang/String;)V

    const-string v3, "mime_type"
    invoke-virtual {v2, v3, p3}, Landroid/content/ContentValues;->put(Ljava/lang/String;Ljava/lang/String;)V

    sget v3, Landroid/os/Build$VERSION;->SDK_INT:I
    const/16 v4, 0x1d
    if-lt v3, v4, :insert_vid

    const-string v3, "relative_path"
    const-string v4, "Movies/2000sCam"
    invoke-virtual {v2, v3, v4}, Landroid/content/ContentValues;->put(Ljava/lang/String;Ljava/lang/String;)V

    :insert_vid
    iget-object v3, p0, Lcom/retro2000scam/app/AndroidBridge;->ctx:Landroid/content/Context;
    invoke-virtual {v3}, Landroid/content/Context;->getContentResolver()Landroid/content/ContentResolver;
    move-result-object v3

    sget-object v4, Landroid/provider/MediaStore$Video$Media;->EXTERNAL_CONTENT_URI:Landroid/net/Uri;
    invoke-virtual {v3, v4, v2}, Landroid/content/ContentResolver;->insert(Landroid/net/Uri;Landroid/content/ContentValues;)Landroid/net/Uri;
    move-result-object v4
    if-eqz v4, :fail_vid

    invoke-virtual {v3, v4}, Landroid/content/ContentResolver;->openOutputStream(Landroid/net/Uri;)Ljava/io/OutputStream;
    move-result-object v5
    if-eqz v5, :fail_vid

    invoke-virtual {v5, v1}, Ljava/io/OutputStream;->write([B)V
    invoke-virtual {v5}, Ljava/io/OutputStream;->flush()V
    invoke-virtual {v5}, Ljava/io/OutputStream;->close()V

    const/4 v0, 0x1
    return v0
    :try_end
    .catch Ljava/lang/Throwable; {:try_start .. :try_end} :fail_vid

    :fail_vid
    return v0
.end method
