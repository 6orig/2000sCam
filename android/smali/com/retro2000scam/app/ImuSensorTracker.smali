.class public Lcom/retro2000scam/app/ImuSensorTracker;
.super Ljava/lang/Object;
.implements Landroid/hardware/SensorEventListener;

.field private sensorMgr:Landroid/hardware/SensorManager;
.field private gravSensor:Landroid/hardware/Sensor;
.field private gyroSensor:Landroid/hardware/Sensor;

.field public volatile hasData:Z
.field public volatile gx:F
.field public volatile gy:F
.field public volatile gz:F
.field public volatile wx:F
.field public volatile wy:F
.field public volatile wz:F

.method public constructor <init>(Landroid/content/Context;)V
    .locals 2

    invoke-direct {p0}, Ljava/lang/Object;-><init>()V

    const v0, 0x411cf5c3    # 9.81f
    iput v0, p0, Lcom/retro2000scam/app/ImuSensorTracker;->gy:F

    :try_start
    const-string v0, "sensor"
    invoke-virtual {p1, v0}, Landroid/content/Context;->getSystemService(Ljava/lang/String;)Ljava/lang/Object;
    move-result-object v0
    if-eqz v0, :done

    check-cast v0, Landroid/hardware/SensorManager;
    iput-object v0, p0, Lcom/retro2000scam/app/ImuSensorTracker;->sensorMgr:Landroid/hardware/SensorManager;

    # Prefer TYPE_GRAVITY (9), fall back to TYPE_ACCELEROMETER (1)
    const/16 v1, 0x9
    invoke-virtual {v0, v1}, Landroid/hardware/SensorManager;->getDefaultSensor(I)Landroid/hardware/Sensor;
    move-result-object v1
    if-nez v1, :have_grav

    const/4 v1, 0x1
    invoke-virtual {v0, v1}, Landroid/hardware/SensorManager;->getDefaultSensor(I)Landroid/hardware/Sensor;
    move-result-object v1

    :have_grav
    iput-object v1, p0, Lcom/retro2000scam/app/ImuSensorTracker;->gravSensor:Landroid/hardware/Sensor;

    # TYPE_GYROSCOPE (4)
    const/4 v1, 0x4
    invoke-virtual {v0, v1}, Landroid/hardware/SensorManager;->getDefaultSensor(I)Landroid/hardware/Sensor;
    move-result-object v1
    iput-object v1, p0, Lcom/retro2000scam/app/ImuSensorTracker;->gyroSensor:Landroid/hardware/Sensor;
    :try_end
    .catch Ljava/lang/Throwable; {:try_start .. :try_end} :done

    :done
    return-void
.end method

.method public start()V
    .locals 3

    :try_start
    iget-object v0, p0, Lcom/retro2000scam/app/ImuSensorTracker;->sensorMgr:Landroid/hardware/SensorManager;
    if-eqz v0, :done

    const/4 v2, 0x1    # SENSOR_DELAY_GAME

    iget-object v1, p0, Lcom/retro2000scam/app/ImuSensorTracker;->gravSensor:Landroid/hardware/Sensor;
    if-eqz v1, :try_gyro
    invoke-virtual {v0, p0, v1, v2}, Landroid/hardware/SensorManager;->registerListener(Landroid/hardware/SensorEventListener;Landroid/hardware/Sensor;I)Z

    :try_gyro
    iget-object v1, p0, Lcom/retro2000scam/app/ImuSensorTracker;->gyroSensor:Landroid/hardware/Sensor;
    if-eqz v1, :done
    invoke-virtual {v0, p0, v1, v2}, Landroid/hardware/SensorManager;->registerListener(Landroid/hardware/SensorEventListener;Landroid/hardware/Sensor;I)Z
    :try_end
    .catch Ljava/lang/Throwable; {:try_start .. :try_end} :done

    :done
    return-void
.end method

.method public stop()V
    .locals 1

    :try_start
    iget-object v0, p0, Lcom/retro2000scam/app/ImuSensorTracker;->sensorMgr:Landroid/hardware/SensorManager;
    if-eqz v0, :done
    invoke-virtual {v0, p0}, Landroid/hardware/SensorManager;->unregisterListener(Landroid/hardware/SensorEventListener;)V
    :try_end
    .catch Ljava/lang/Throwable; {:try_start .. :try_end} :done

    :done
    return-void
.end method

.method public onSensorChanged(Landroid/hardware/SensorEvent;)V
    .locals 5

    if-eqz p1, :done
    iget-object v0, p1, Landroid/hardware/SensorEvent;->sensor:Landroid/hardware/Sensor;
    if-eqz v0, :done
    iget-object v1, p1, Landroid/hardware/SensorEvent;->values:[F
    if-eqz v1, :done
    array-length v2, v1
    const/4 v3, 0x3
    if-ge v2, v3, :read_vals
    return-void

    :read_vals
    invoke-virtual {v0}, Landroid/hardware/Sensor;->getType()I
    move-result v0

    const/4 v2, 0x0
    aget v2, v1, v2
    const/4 v3, 0x1
    aget v3, v1, v3
    const/4 v4, 0x2
    aget v4, v1, v4

    const/16 v1, 0x9
    if-eq v0, v1, :store_grav
    const/4 v1, 0x1
    if-eq v0, v1, :store_grav

    const/4 v1, 0x4
    if-ne v0, v1, :done

    iput v2, p0, Lcom/retro2000scam/app/ImuSensorTracker;->wx:F
    iput v3, p0, Lcom/retro2000scam/app/ImuSensorTracker;->wy:F
    iput v4, p0, Lcom/retro2000scam/app/ImuSensorTracker;->wz:F
    const/4 v1, 0x1
    iput-boolean v1, p0, Lcom/retro2000scam/app/ImuSensorTracker;->hasData:Z
    return-void

    :store_grav
    iput v2, p0, Lcom/retro2000scam/app/ImuSensorTracker;->gx:F
    iput v3, p0, Lcom/retro2000scam/app/ImuSensorTracker;->gy:F
    iput v4, p0, Lcom/retro2000scam/app/ImuSensorTracker;->gz:F
    const/4 v1, 0x1
    iput-boolean v1, p0, Lcom/retro2000scam/app/ImuSensorTracker;->hasData:Z

    :done
    return-void
.end method

.method public onAccuracyChanged(Landroid/hardware/Sensor;I)V
    .locals 0

    return-void
.end method
