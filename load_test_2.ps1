$url1 = "http://localhost/gateway/countries/name/india"
$key1 = "gw_UYe7nlab5h3ooL1DkyOBnn4llOZsJVZSmB3euX7zlqI"

$url2 = "http://localhost/gateway/pokemon/pokemon/pikachu"
$key2 = "gw_slD5HQsrrV1sWO8cPG6EdQOREDykdswqwOooq82h6us"

$total1 = 0; $success1 = 0; $blocked1 = 0;
$total2 = 0; $success2 = 0; $blocked2 = 0;

$firstBlocked = $null

Write-Host "Starting Load Test 1 (Countries)..."
for ($i = 1; $i -le 80; $i++) {
    $total1++
    try {
        # Using basic parsing
        $resp = Invoke-WebRequest -Uri $url1 -Headers @{"X-API-Key" = $key1 } -UseBasicParsing -ErrorAction Stop
        Write-Host "Request $i - Status: $($resp.StatusCode)" -ForegroundColor Green
        $success1++
    }
    catch {
        if ($_.Exception.Response) {
            $statusCode = $_.Exception.Response.StatusCode.value__
            if ($statusCode -eq 429) {
                Write-Host "Request $i - BLOCKED: 429" -ForegroundColor Red
                $blocked1++
                if ($null -eq $firstBlocked) { $firstBlocked = "Countries" }
            }
            else {
                Write-Host "Request $i - ERROR: $statusCode" -ForegroundColor Yellow
            }
        }
        else {
            Write-Host "Request $i - ERROR: $($_.Exception.Message)" -ForegroundColor Yellow
        }
    }
}

Write-Host "`nStarting Load Test 2 (Pokemon)..."
for ($i = 1; $i -le 80; $i++) {
    $total2++
    try {
        $resp = Invoke-WebRequest -Uri $url2 -Headers @{"X-API-Key" = $key2 } -UseBasicParsing -ErrorAction Stop
        Write-Host "Request $i - Status: $($resp.StatusCode)" -ForegroundColor Green
        $success2++
    }
    catch {
        if ($_.Exception.Response) {
            $statusCode = $_.Exception.Response.StatusCode.value__
            if ($statusCode -eq 429) {
                Write-Host "Request $i - BLOCKED: 429" -ForegroundColor Red
                $blocked2++
                if ($null -eq $firstBlocked) { $firstBlocked = "Pokemon" }
            }
            else {
                Write-Host "Request $i - ERROR: $statusCode" -ForegroundColor Yellow
            }
        }
        else {
            Write-Host "Request $i - ERROR: $($_.Exception.Message)" -ForegroundColor Yellow
        }
    }
}

Write-Host "`n=== SUMMARY ==="
Write-Host "Total requests sent: $($total1 + $total2)"
Write-Host "Countries: $success1 succeeded, $blocked1 blocked"
Write-Host "Pokemon: $success2 succeeded, $blocked2 blocked"
Write-Host "Total succeeded: $($success1 + $success2)"
Write-Host "Total blocked: $($blocked1 + $blocked2)"

if ($firstBlocked) {
    Write-Host "First service rate limited: $firstBlocked" -ForegroundColor Yellow
}
else {
    Write-Host "No service was rate limited."
}
