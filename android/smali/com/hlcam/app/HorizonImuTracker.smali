.class public Lcom/hlcam/app/HorizonImuTracker;
.super Ljava/lang/Object;
.implements Landroid/hardware/SensorEventListener;

.field private final sensorMgr:Landroid/hardware/SensorManager;
.field private final rotSensor:Landroid/hardware/Sensor;
.field private final gyroSensor:Landroid/hardware/Sensor;
.field private final gravSensor:Landroid/hardware/Sensor;
.field private final rotMat:[F

.field private volatile active:Z
.field private volatile hasQuat:Z
.field private volatile upX:F
.field private volatile upY:F
.field private volatile upZ:F
.field private volatile wx:F
.field private volatile wy:F
.field private volatile wz:F
.field private volatile ax:F
.field private volatile ay:F
.field private volatile az:F
.field private volatile hz:F
.field private lastGyroNs:J

.method public constructor <init>(Landroid/content/Context;)V
    .locals 3

    invoke-direct {p0}, Ljava/lang/Object;-><init>()V

    const/16 v0, 0x9
    new-array v1, v0, [F
    iput-object v1, p0, Lcom/hlcam/app/HorizonImuTracker;->rotMat:[F

    const/high16 v1, 0x3f800000    # 1.0f
    iput v1, p0, Lcom/hlcam/app/HorizonImuTracker;->upY:F
    const v1, 0x411cf5c3           # 9.81f
    iput v1, p0, Lcom/hlcam/app/HorizonImuTracker;->ay:F
    const/high16 v1, 0x43480000    # 200.0f
    iput v1, p0, Lcom/hlcam/app/HorizonImuTracker;->hz:F

    const-string v1, "sensor"
    invoke-virtual {p1, v1}, Landroid/content/Context;->getSystemService(Ljava/lang/String;)Ljava/lang/Object;
    move-result-object v1
    check-cast v1, Landroid/hardware/SensorManager;
    iput-object v1, p0, Lcom/hlcam/app/HorizonImuTracker;->sensorMgr:Landroid/hardware/SensorManager;

    if-eqz v1, :no_mgr

    # Primary 6-DOF quaternion sensor: TYPE_GAME_ROTATION_VECTOR (15), fallback TYPE_ROTATION_VECTOR (11)
    const/16 v2, 0xf
    invoke-virtual {v1, v2}, Landroid/hardware/SensorManager;->getDefaultSensor(I)Landroid/hardware/Sensor;
    move-result-object v2
    if-nez v2, :got_rot
    const/16 v2, 0xb
    invoke-virtual {v1, v2}, Landroid/hardware/SensorManager;->getDefaultSensor(I)Landroid/hardware/Sensor;
    move-result-object v2
    :got_rot
    iput-object v2, p0, Lcom/hlcam/app/HorizonImuTracker;->rotSensor:Landroid/hardware/Sensor;

    # TYPE_GYROSCOPE (4)
    const/4 v2, 0x4
    invoke-virtual {v1, v2}, Landroid/hardware/SensorManager;->getDefaultSensor(I)Landroid/hardware/Sensor;
    move-result-object v2
    iput-object v2, p0, Lcom/hlcam/app/HorizonImuTracker;->gyroSensor:Landroid/hardware/Sensor;

    # TYPE_GRAVITY (9), fallback TYPE_ACCELEROMETER (1)
    invoke-virtual {v1, v0}, Landroid/hardware/SensorManager;->getDefaultSensor(I)Landroid/hardware/Sensor;
    move-result-object v2
    if-nez v2, :got_grav
    const/4 v2, 0x1
    invoke-virtual {v1, v2}, Landroid/hardware/SensorManager;->getDefaultSensor(I)Landroid/hardware/Sensor;
    move-result-object v2
    :got_grav
    iput-object v2, p0, Lcom/hlcam/app/HorizonImuTracker;->gravSensor:Landroid/hardware/Sensor;

    :no_mgr
    return-void
.end method

.method public start()V
    .locals 3

    :try_start
    iget-object v0, p0, Lcom/hlcam/app/HorizonImuTracker;->sensorMgr:Landroid/hardware/SensorManager;
    if-eqz v0, :done

    const/4 v1, 0x0    # SENSOR_DELAY_FASTEST (0us -> 200Hz-500Hz)

    iget-object v2, p0, Lcom/hlcam/app/HorizonImuTracker;->rotSensor:Landroid/hardware/Sensor;
    if-eqz v2, :try_gyro
    invoke-virtual {v0, p0, v2, v1}, Landroid/hardware/SensorManager;->registerListener(Landroid/hardware/SensorEventListener;Landroid/hardware/Sensor;I)Z

    :try_gyro
    iget-object v2, p0, Lcom/hlcam/app/HorizonImuTracker;->gyroSensor:Landroid/hardware/Sensor;
    if-eqz v2, :try_grav
    invoke-virtual {v0, p0, v2, v1}, Landroid/hardware/SensorManager;->registerListener(Landroid/hardware/SensorEventListener;Landroid/hardware/Sensor;I)Z

    :try_grav
    iget-object v2, p0, Lcom/hlcam/app/HorizonImuTracker;->gravSensor:Landroid/hardware/Sensor;
    if-eqz v2, :done
    invoke-virtual {v0, p0, v2, v1}, Landroid/hardware/SensorManager;->registerListener(Landroid/hardware/SensorEventListener;Landroid/hardware/Sensor;I)Z
    :try_end
    .catch Ljava/lang/Throwable; {:try_start .. :try_end} :done

    :done
    return-void
.end method

.method public stop()V
    .locals 1

    :try_start
    iget-object v0, p0, Lcom/hlcam/app/HorizonImuTracker;->sensorMgr:Landroid/hardware/SensorManager;
    if-eqz v0, :done
    invoke-virtual {v0, p0}, Landroid/hardware/SensorManager;->unregisterListener(Landroid/hardware/SensorEventListener;)V
    :try_end
    .catch Ljava/lang/Throwable; {:try_start .. :try_end} :done

    :done
    return-void
.end method

.method public onAccuracyChanged(Landroid/hardware/Sensor;I)V
    .locals 0

    return-void
.end method

.method public onSensorChanged(Landroid/hardware/SensorEvent;)V
    .locals 8

    if-eqz p1, :done
    iget-object v0, p1, Landroid/hardware/SensorEvent;->sensor:Landroid/hardware/Sensor;
    if-eqz v0, :done
    iget-object v1, p1, Landroid/hardware/SensorEvent;->values:[F
    if-eqz v1, :done

    invoke-virtual {v0}, Landroid/hardware/Sensor;->getType()I
    move-result v0

    const/4 v2, 0x1

    # Check TYPE_GAME_ROTATION_VECTOR (15) or TYPE_ROTATION_VECTOR (11)
    const/16 v3, 0xf
    if-eq v0, v3, :is_rot_vec
    const/16 v3, 0xb
    if-ne v0, v3, :check_gyro

    :is_rot_vec
    iget-object v3, p0, Lcom/hlcam/app/HorizonImuTracker;->rotMat:[F
    invoke-static {v3, v1}, Landroid/hardware/SensorManager;->getRotationMatrixFromVector([F[F)V
    const/4 v4, 0x6
    aget v4, v3, v4
    iput v4, p0, Lcom/hlcam/app/HorizonImuTracker;->upX:F
    const/4 v4, 0x7
    aget v4, v3, v4
    iput v4, p0, Lcom/hlcam/app/HorizonImuTracker;->upY:F
    const/16 v4, 0x8
    aget v4, v3, v4
    iput v4, p0, Lcom/hlcam/app/HorizonImuTracker;->upZ:F
    iput-boolean v2, p0, Lcom/hlcam/app/HorizonImuTracker;->hasQuat:Z
    iput-boolean v2, p0, Lcom/hlcam/app/HorizonImuTracker;->active:Z
    return-void

    :check_gyro
    const/4 v3, 0x4
    if-ne v0, v3, :check_grav
    array-length v3, v1
    const/4 v4, 0x3
    if-lt v3, v4, :done

    const/4 v3, 0x0
    aget v3, v1, v3
    iput v3, p0, Lcom/hlcam/app/HorizonImuTracker;->wx:F
    aget v3, v1, v2
    iput v3, p0, Lcom/hlcam/app/HorizonImuTracker;->wy:F
    const/4 v3, 0x2
    aget v3, v1, v3
    iput v3, p0, Lcom/hlcam/app/HorizonImuTracker;->wz:F
    iput-boolean v2, p0, Lcom/hlcam/app/HorizonImuTracker;->active:Z

    # Compute live IMU sampling frequency (Hz) from nanosecond delta
    iget-wide v4, p1, Landroid/hardware/SensorEvent;->timestamp:J
    iget-wide v6, p0, Lcom/hlcam/app/HorizonImuTracker;->lastGyroNs:J
    iput-wide v4, p0, Lcom/hlcam/app/HorizonImuTracker;->lastGyroNs:J
    sub-long/2addr v4, v6
    const-wide/32 v6, 0x7a120      # 0.5 ms min
    cmp-long v3, v4, v6
    if-lez v3, :done
    const-wide/32 v6, 0x5f5e100    # 100 ms max
    cmp-long v3, v4, v6
    if-gez v3, :done
    long-to-float v3, v4
    const v4, 0x4e6e6b28           # 1.0e9f
    div-float/2addr v4, v3
    iget v3, p0, Lcom/hlcam/app/HorizonImuTracker;->hz:F
    const v5, 0x3f666666           # 0.9f
    mul-float/2addr v3, v5
    const v5, 0x3dcccccd           # 0.1f
    mul-float/2addr v4, v5
    add-float/2addr v3, v4
    iput v3, p0, Lcom/hlcam/app/HorizonImuTracker;->hz:F
    return-void

    :check_grav
    const/16 v3, 0x9
    if-eq v0, v3, :is_grav
    if-ne v0, v2, :done

    :is_grav
    array-length v3, v1
    const/4 v4, 0x3
    if-lt v3, v4, :done

    const/4 v3, 0x0
    aget v3, v1, v3
    iput v3, p0, Lcom/hlcam/app/HorizonImuTracker;->ax:F
    aget v4, v1, v2
    iput v4, p0, Lcom/hlcam/app/HorizonImuTracker;->ay:F
    const/4 v5, 0x2
    aget v5, v1, v5
    iput v5, p0, Lcom/hlcam/app/HorizonImuTracker;->az:F
    iput-boolean v2, p0, Lcom/hlcam/app/HorizonImuTracker;->active:Z

    # Fallback: if device lacks rotation-vector sensor, populate up vector from gravity/accelerometer
    iget-boolean v2, p0, Lcom/hlcam/app/HorizonImuTracker;->hasQuat:Z
    if-nez v2, :done
    iput v3, p0, Lcom/hlcam/app/HorizonImuTracker;->upX:F
    iput v4, p0, Lcom/hlcam/app/HorizonImuTracker;->upY:F
    iput v5, p0, Lcom/hlcam/app/HorizonImuTracker;->upZ:F

    :done
    return-void
.end method

.method public getCsv()Ljava/lang/String;
    .locals 3

    iget-boolean v0, p0, Lcom/hlcam/app/HorizonImuTracker;->active:Z
    if-nez v0, :build_active
    const-string v0, "0,0,1,0,0,0,0,0,9.81,0,0"
    return-object v0

    :build_active
    new-instance v0, Ljava/lang/StringBuilder;
    const/16 v1, 0x60
    invoke-direct {v0, v1}, Ljava/lang/StringBuilder;-><init>(I)V

    const-string v1, "1,"
    invoke-virtual {v0, v1}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;
    const-string v1, ","

    iget v2, p0, Lcom/hlcam/app/HorizonImuTracker;->upX:F
    invoke-virtual {v0, v2}, Ljava/lang/StringBuilder;->append(F)Ljava/lang/StringBuilder;
    invoke-virtual {v0, v1}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    iget v2, p0, Lcom/hlcam/app/HorizonImuTracker;->upY:F
    invoke-virtual {v0, v2}, Ljava/lang/StringBuilder;->append(F)Ljava/lang/StringBuilder;
    invoke-virtual {v0, v1}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    iget v2, p0, Lcom/hlcam/app/HorizonImuTracker;->upZ:F
    invoke-virtual {v0, v2}, Ljava/lang/StringBuilder;->append(F)Ljava/lang/StringBuilder;
    invoke-virtual {v0, v1}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    iget v2, p0, Lcom/hlcam/app/HorizonImuTracker;->wx:F
    invoke-virtual {v0, v2}, Ljava/lang/StringBuilder;->append(F)Ljava/lang/StringBuilder;
    invoke-virtual {v0, v1}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    iget v2, p0, Lcom/hlcam/app/HorizonImuTracker;->wy:F
    invoke-virtual {v0, v2}, Ljava/lang/StringBuilder;->append(F)Ljava/lang/StringBuilder;
    invoke-virtual {v0, v1}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    iget v2, p0, Lcom/hlcam/app/HorizonImuTracker;->wz:F
    invoke-virtual {v0, v2}, Ljava/lang/StringBuilder;->append(F)Ljava/lang/StringBuilder;
    invoke-virtual {v0, v1}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    iget v2, p0, Lcom/hlcam/app/HorizonImuTracker;->ax:F
    invoke-virtual {v0, v2}, Ljava/lang/StringBuilder;->append(F)Ljava/lang/StringBuilder;
    invoke-virtual {v0, v1}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    iget v2, p0, Lcom/hlcam/app/HorizonImuTracker;->ay:F
    invoke-virtual {v0, v2}, Ljava/lang/StringBuilder;->append(F)Ljava/lang/StringBuilder;
    invoke-virtual {v0, v1}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    iget v2, p0, Lcom/hlcam/app/HorizonImuTracker;->az:F
    invoke-virtual {v0, v2}, Ljava/lang/StringBuilder;->append(F)Ljava/lang/StringBuilder;
    invoke-virtual {v0, v1}, Ljava/lang/StringBuilder;->append(Ljava/lang/String;)Ljava/lang/StringBuilder;

    iget v2, p0, Lcom/hlcam/app/HorizonImuTracker;->hz:F
    invoke-virtual {v0, v2}, Ljava/lang/StringBuilder;->append(F)Ljava/lang/StringBuilder;

    invoke-virtual {v0}, Ljava/lang/StringBuilder;->toString()Ljava/lang/String;
    move-result-object v0
    return-object v0
.end method
