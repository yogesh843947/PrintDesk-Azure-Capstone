# ==========================================
# PrintDesk Azure Capstone
# Terraform Infrastructure Configuration
# ==========================================

# Existing Resource Group
data "azurerm_resource_group" "printdesk" {
  name = var.resource_group_name
}

# ==========================================
# Virtual Network
# ==========================================

resource "azurerm_virtual_network" "printdesk_vnet" {
  name                = "${var.project_name}-vnet"
  address_space       = ["10.10.0.0/16"]
  location            = data.azurerm_resource_group.printdesk.location
  resource_group_name = data.azurerm_resource_group.printdesk.name

  tags = var.tags
}

# ==========================================
# Subnet
# ==========================================

resource "azurerm_subnet" "printdesk_subnet" {
  name                 = "${var.project_name}-subnet"
  resource_group_name  = data.azurerm_resource_group.printdesk.name
  virtual_network_name = azurerm_virtual_network.printdesk_vnet.name
  address_prefixes     = ["10.10.1.0/24"]
}

# ==========================================
# Network Security Group
# ==========================================

resource "azurerm_network_security_group" "printdesk_nsg" {
  name                = "${var.project_name}-nsg"
  location            = data.azurerm_resource_group.printdesk.location
  resource_group_name = data.azurerm_resource_group.printdesk.name

  # SSH Access
  security_rule {
    name                       = "AllowApprovedSSH"
    priority                   = 100
    direction                  = "Inbound"
    access                     = "Allow"
    protocol                   = "Tcp"
    source_port_range          = "*"
    destination_port_range     = "22"
    source_address_prefix      = var.allowed_ssh_cidr
    destination_address_prefix = "*"
  }

  # PrintDesk HTTP Access
  security_rule {
    name                       = "AllowPrintDeskHTTP"
    priority                   = 110
    direction                  = "Inbound"
    access                     = "Allow"
    protocol                   = "Tcp"
    source_port_range          = "*"
    destination_port_range     = "80"
    source_address_prefix      = "138.252.201.31/32"
    destination_address_prefix = "*"
  }

  tags = var.tags
}

# ==========================================
# Public IP Address
# ==========================================

resource "azurerm_public_ip" "printdesk_ip" {
  name                = "${var.project_name}-public-ip"
  location            = data.azurerm_resource_group.printdesk.location
  resource_group_name = data.azurerm_resource_group.printdesk.name

  allocation_method = "Static"
  sku               = "Standard"

  tags = var.tags
}

# ==========================================
# Network Interface
# ==========================================

resource "azurerm_network_interface" "printdesk_nic" {
  name                = "${var.project_name}-nic"
  location            = data.azurerm_resource_group.printdesk.location
  resource_group_name = data.azurerm_resource_group.printdesk.name

  ip_configuration {
    name                          = "internal"
    subnet_id                     = azurerm_subnet.printdesk_subnet.id
    private_ip_address_allocation = "Dynamic"
    public_ip_address_id          = azurerm_public_ip.printdesk_ip.id
  }

  tags = var.tags
}

# ==========================================
# Associate NSG with NIC
# ==========================================

resource "azurerm_network_interface_security_group_association" "printdesk" {
  network_interface_id      = azurerm_network_interface.printdesk_nic.id
  network_security_group_id = azurerm_network_security_group.printdesk_nsg.id
}

# ==========================================
# Ubuntu Linux Virtual Machine
# ==========================================

resource "azurerm_linux_virtual_machine" "printdesk_vm" {
  name                = "${var.project_name}-vm"
  resource_group_name = data.azurerm_resource_group.printdesk.name
  location            = data.azurerm_resource_group.printdesk.location

  # VM Size
  size = var.vm_size

  # Administrator
  admin_username                  = var.admin_username
  disable_password_authentication = true

  # Network Interface
  network_interface_ids = [
    azurerm_network_interface.printdesk_nic.id
  ]

  # SSH Authentication
  admin_ssh_key {
    username   = var.admin_username
    public_key = file(var.ssh_public_key_path)
  }

  # Operating System Disk
  os_disk {
    caching              = "ReadWrite"
    storage_account_type = "Standard_LRS"
  }

  # Ubuntu 22.04 LTS
  source_image_reference {
    publisher = "Canonical"
    offer     = "0001-com-ubuntu-server-jammy"
    sku       = "22_04-lts-gen2"
    version   = "latest"
  }

  # User-Assigned Managed Identity
  identity {
    type         = "UserAssigned"
    identity_ids = [var.runtime_identity_id]
  }

  tags = var.tags
}
